# frozen_string_literal: true

require "fileutils"
require "json"
require "open3"
require "securerandom"
require "jekyll"

module NewPostReminder
  ZERO_SHA = "0" * 40

  # No plugin loading, rendering, generators, or historical build code.
  class MetadataSite < Jekyll::Site
    def setup
      self.converters = [
        Jekyll::Converters::Markdown.new(config),
        Jekyll::Converters::Identity.new(config),
      ]
      self.generators = []
    end
  end

  class Repository
    def initialize(root)
      @root = File.expand_path(root)
    end

    def git(*args)
      stdout, stderr, status = Open3.capture3("git", "-C", @root, *args)
      raise "git #{args.first} failed: #{stderr.strip}" unless status.success?
      stdout
    end

    def ensure_commit(sha)
      return if sha == ZERO_SHA
      return if system("git", "-C", @root, "cat-file", "-e", "#{sha}^{commit}",
                       :out => File::NULL, :err => File::NULL)
      # Full checkout history can still omit the old side of a force-push.
      git("fetch", "--no-tags", "origin", sha)
      git("cat-file", "-e", "#{sha}^{commit}")
    end

    def entries(sha)
      git("ls-tree", "-r", "-z", sha).split("\0").map do |entry|
        metadata, path = entry.split("\t", 2)
        mode, type, oid = metadata.split(" ")
        { "path" => path, "mode" => mode, "type" => type, "oid" => oid }
      end
    end

    def blob(oid)
      git("cat-file", "blob", oid)
    end

    def document_blob(oid)
      # Peek rather than copying potentially large binary assets into snapshots.
      Open3.popen3("git", "-C", @root, "cat-file", "blob", oid) do |stdin, stdout, stderr, wait|
        stdin.close
        prefix = stdout.read(4).to_s
        if prefix.match?(/\A---\s/)
          content = prefix + stdout.read
          error = stderr.read
          raise "Cannot read git blob #{oid}: #{error}" unless wait.value.success?
          content
        else
          stdout.close
          error = stderr.read
          status = wait.value
          unless status.success? || status.signaled? || error.empty?
            raise "Cannot inspect git blob #{oid}: #{error}"
          end
          nil
        end
      end
    end

    def renames(before, after)
      return {} if before == ZERO_SHA
      fields = git("diff", "--no-ext-diff", "--no-textconv", "--name-status", "-z",
                   "--find-renames", before, after, "--").split("\0")
      result = {}
      until fields.empty?
        status = fields.shift
        old_path = fields.shift
        if status.start_with?("R", "C")
          new_path = fields.shift
          result[new_path] = old_path if status.start_with?("R")
        end
      end
      result
    end
  end

  class Detector
    def initialize(repository, scratch_parent: Dir.pwd)
      @repository = repository
      @scratch_parent = File.expand_path(scratch_parent)
    end

    def detect(before, after)
      [before, after].each do |sha|
        raise "Expected a full 40-character commit SHA" unless sha&.match?(/\A[0-9a-f]{40}\z/)
      end
      raise "The push has no after commit" if after == ZERO_SHA
      @repository.ensure_commit(before)
      @repository.ensure_commit(after)
      old_posts = manifest(before)
      posts = manifest(after)
      renames = @repository.renames(before, after)
      old_paths = old_posts.map { |post| post.fetch("path") }
      old_urls = old_posts.map { |post| post.fetch("url") }
      newly_public = posts.reject do |post|
        old_paths.include?(post["path"]) ||
          old_paths.include?(renames[post["path"]]) ||
          old_urls.include?(post["url"])
      end
      { "before" => before, "after" => after, "new_posts" => newly_public }
    end

    def manifest(sha)
      return [] if sha == ZERO_SHA
      entries = @repository.entries(sha)
      config_entry = entries.find { |entry| entry["path"] == "_config.yml" }
      raw_config = if config_entry
                     regular_file!(config_entry)
                     begin
                       SafeYAML.load(@repository.blob(config_entry["oid"])) || {}
                     rescue StandardError => error
                       raise "_config.yml: #{error.message}"
                     end
                   else
                     {}
                   end
      raise "_config.yml must contain a mapping" unless raw_config.is_a?(Hash)

      scratch = File.join(@scratch_parent, ".new-post-metadata-#{Process.pid}-#{SecureRandom.hex(8)}")
      FileUtils.mkdir_p(scratch)
      begin
        config = Jekyll::Configuration.from(raw_config).backwards_compatibilize
        collection_dir = config["collections_dir"].to_s
        unless !collection_dir.start_with?("/") && !collection_dir.split("/").include?("..")
          raise "_config.yml collections_dir must stay inside the repository"
        end
        # Override all executable/input-location settings from the historical tree.
        config.merge!(
          "source" => scratch, "destination" => File.join(scratch, "_site"),
          "theme" => nil, "plugins" => [], "whitelist" => [], "safe" => true,
          "plugins_dir" => [], "incremental" => false, "strict_front_matter" => true,
          "unpublished" => false
        )
        collection_path = File.join(collection_dir, "_blog_posts").sub(%r{\A/}, "")
        entries.each do |entry|
          next unless entry["path"].start_with?("#{collection_path}/")
          regular_file!(entry)
          content = @repository.document_blob(entry["oid"])
          next unless content
          destination = File.join(scratch, entry["path"])
          FileUtils.mkdir_p(File.dirname(destination))
          File.binwrite(destination, content)
        end

        site = MetadataSite.new(config)
        collection = site.collections["blog_posts"]
        return [] unless collection
        collection.filtered_entries.each do |path|
          doc = Jekyll::Document.new(collection.collection_dir(path), :site => site, :collection => collection)
          begin
            content = File.binread(doc.path).force_encoding(config["encoding"])
            unless content.match?(Jekyll::Document::YAML_FRONT_MATTER_REGEXP)
              raise "missing closing YAML front matter delimiter"
            end
            doc.read
          rescue StandardError => error
            raise "#{doc.relative_path}: #{error.message}"
          end
          collection.docs << doc if doc.published?
        end
        collection.docs.select { |doc| doc.data["post_published"] && doc.write? }.map do |doc|
          {
            "path" => doc.path.delete_prefix("#{scratch}/"),
            "title" => doc.data["title"].to_s,
            "url" => public_url(config, doc.url),
          }
        end.sort_by { |post| post["path"] }
      ensure
        Jekyll.sites.delete(site) if defined?(site) && site
        FileUtils.remove_entry(scratch)
      end
    rescue StandardError => error
      raise "#{sha}: #{error.message}"
    end

    private

    def regular_file!(entry)
      return if entry["type"] == "blob" && %w[100644 100755].include?(entry["mode"])
      raise "#{entry['path']}: only regular metadata files are supported (no symlinks/submodules)"
    end

    def public_url(config, path)
      path = path.sub(%r{/index\z}, "/")
      origin = config["url"].to_s.sub(%r{/+\z}, "")
      raise "_config.yml url must be an absolute HTTP(S) site URL" unless origin.match?(%r{\Ahttps?://[^/]+})
      baseurl = config["baseurl"].to_s.sub(%r{/+\z}, "")
      baseurl = "/#{baseurl}" unless baseurl.empty? || baseurl.start_with?("/")
      "#{origin}#{baseurl}#{path}"
    end
  end
end

if $PROGRAM_NAME == __FILE__
  begin
    before, after, output = ARGV
    raise "Usage: bundle exec ruby scripts/new_post_reminder.rb BEFORE AFTER OUTPUT.json" unless ARGV.length == 3
    result = NewPostReminder::Detector.new(NewPostReminder::Repository.new(Dir.pwd)).detect(before, after)
    File.write(output, JSON.pretty_generate(result) + "\n")
    puts "Detected #{result.fetch('new_posts').length} newly public blog post(s)."
  rescue StandardError => error
    warn "New-post metadata detection failed: #{error.message.gsub(/[\r\n]/, ' ')}"
    exit 1
  end
end
