# frozen_string_literal: true

require "json"
require "uri"
require "jekyll"
require "nokogiri"
require_relative "inline_equations"

module NewsletterContent
  def self.email_html(content, url, prefix)
    fragment = Nokogiri::HTML.fragment(content)
    fragment.css("script").each do |script|
      if script["type"].to_s.start_with?("math/tex")
        if script["type"].include?("mode=display")
          replacement = Nokogiri::XML::Node.new("div", fragment.document)
          replacement["class"] = "buttondown-block-math"
          replacement.content = script.content
          script.replace(replacement)
        else
          script.replace(Nokogiri::HTML.fragment(InlineEquations.render(script.content)))
        end
      else
        script.remove
      end
    end
    fragment.css("style, link, iframe, object, embed, form").remove
    InlineEquations.convert(fragment)
    fragment.css("*").each do |node|
      node.attribute_nodes.each do |attribute|
        node.remove_attribute(attribute.name) if attribute.name.downcase.start_with?("on")
      end
      node["id"] = "#{prefix}-#{node['id']}" if node["id"]
      %w[href src poster].each do |attribute|
        next unless node[attribute]
        if attribute == "href" && node[attribute].start_with?("#")
          node[attribute] = "##{prefix}-#{node[attribute].delete_prefix('#')}"
          next
        end
        absolute = URI.join(url, node[attribute])
        allowed = %w[http https].include?(absolute.scheme) ||
          (attribute == "href" && absolute.scheme == "mailto")
        raise "Unsupported newsletter #{attribute} URL: #{node[attribute]}" unless allowed && !absolute.userinfo
        node[attribute] = absolute.to_s
      end
    end
    fragment.to_html
  end

  def self.populate(manifest, root: Dir.pwd)
    return manifest if manifest.fetch("new_posts").empty?
    config = Jekyll.configuration(
      "source" => File.expand_path(root), "safe" => true, "incremental" => false,
      "destination" => File.join(File.expand_path(root), ".new-post-reminder", "site")
    )
    site = Jekyll::Site.new(config)
    site.reset
    site.read
    site.generate
    documents = site.collections.fetch("blog_posts").docs
    manifest["new_posts"].each_with_index do |post, index|
      doc = documents.find { |document| document.path == File.join(site.source, post.fetch("path")) }
      unless doc && doc.data["post_published"] && doc.write?
        raise "Newsletter post is not public in the current checkout: #{post.fetch('path')}"
      end
      Jekyll::Renderer.new(site, doc).run
      post["body"] = email_html(doc.content, post.fetch("url"), "newsletter-post-#{index + 1}")
    end
    manifest
  ensure
    Jekyll.sites.delete(site) if defined?(site) && site
  end
end

if $PROGRAM_NAME == __FILE__
  begin
    raise "Usage: bundle exec ruby scripts/newsletter_content.rb MANIFEST.json" unless ARGV.length == 1
    manifest = NewsletterContent.populate(JSON.parse(File.read(ARGV.first)))
    File.write(ARGV.first, JSON.pretty_generate(manifest) + "\n")
    puts "Prepared full newsletter content for #{manifest.fetch('new_posts').length} post(s)."
  rescue StandardError => error
    warn "Newsletter content preparation failed: #{error.message}"
    exit 1
  end
end
