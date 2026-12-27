# frozen_string_literal: true

require "minitest/autorun"
require "digest"
require_relative "../scripts/new_post_reminder"

class NewPostReminderTest < Minitest::Test
  BEFORE = "a" * 40
  AFTER = "b" * 40
  CONFIG = <<~YAML
    url: https://www.itstorque.com
    baseurl: ''
    future: true
    collections:
      blog_posts:
        output: true
        permalink: /blog/:path
    defaults:
      - scope:
          path: _blog_posts
        values:
          title: Untitled Blog Post
          post_published: false
  YAML

  class FakeRepository
    attr_reader :checked, :ranges

    def initialize(before, after, renames = {})
      @trees = { BEFORE => before, AFTER => after }
      @blobs = {}
      @renames = renames
      @checked = []
      @ranges = []
    end

    def ensure_commit(sha)
      @checked << sha
    end

    def entries(sha)
      @trees.fetch(sha).map do |path, content|
        oid = Digest::SHA1.hexdigest(content)
        @blobs[oid] = content
        { "path" => path, "mode" => "100644", "type" => "blob", "oid" => oid }
      end
    end

    def blob(oid)
      @blobs.fetch(oid)
    end

    def document_blob(oid)
      content = blob(oid)
      content if content.start_with?("---")
    end

    def renames(before, after)
      @ranges << [before, after]
      @renames
    end
  end

  def setup
    @scratch = File.expand_path(".new-post-reminder-test-#{Process.pid}-#{SecureRandom.hex(6)}", __dir__)
    FileUtils.mkdir_p(@scratch)
  end

  def teardown
    FileUtils.remove_entry(@scratch)
  end

  def post(metadata = "post_published: true", body = "Post body")
    "---\n#{metadata}\n---\n#{body}\n"
  end

  def tree(files = {}, config = CONFIG)
    { "_config.yml" => config }.merge(files)
  end

  def detect(before, after, renames = {}, before_sha = BEFORE)
    @repository = FakeRepository.new(tree(before), tree(after), renames)
    @detector = NewPostReminder::Detector.new(@repository, scratch_parent: @scratch)
    @detector.detect(before_sha, AFTER).fetch("new_posts")
  end

  def test_new_public_posts_group_into_one_manifest_with_jekyll_urls
    posts = detect({}, "_blog_posts/new/index.md" => post("title: New!\npost_published: true"),
                       "_blog_posts/another.md" => post)
    assert_equal 2, posts.length
    assert_equal "https://www.itstorque.com/blog/new/", posts.last["url"]
    assert_equal "New!", posts.last["title"]
  end

  def test_assets_and_default_unpublished_test_drafts_are_ignored
    posts = detect({}, "_blog_posts/assets/photo.png" => "\x89PNG".b,
                       "_blog_posts/test.md" => post("title: Test"),
                       "_blog_posts/ai_generated_test_post.md" => post("title: Thanks Copilot!"),
                       "_blog_posts/plain.md" => "No front matter")
    assert_empty posts
  end

  def test_post_published_false_or_null_is_not_public
    assert_empty detect({}, "_blog_posts/false.md" => post("post_published: false"),
                            "_blog_posts/null.md" => post("post_published: null"))
  end

  def test_liquid_truthiness_is_preserved_including_a_quoted_false_string
    assert_equal 1, detect({}, "_blog_posts/string.md" => post("post_published: 'false'")).length
  end

  def test_jekyll_published_false_is_excluded
    assert_empty detect({}, "_blog_posts/hidden.md" => post("post_published: true\npublished: false"))
  end

  def test_draft_to_public_transition_is_detected
    posts = detect({ "_blog_posts/post.md" => post("post_published: false") },
                   { "_blog_posts/post.md" => post })
    assert_equal 1, posts.length
  end

  def test_jekyll_unpublished_to_public_transition_is_detected
    posts = detect({ "_blog_posts/post.md" => post("post_published: true\npublished: false") },
                   { "_blog_posts/post.md" => post })
    assert_equal 1, posts.length
  end

  def test_edits_and_permalink_changes_to_public_posts_are_ignored
    assert_empty detect({ "_blog_posts/post.md" => post },
                        { "_blog_posts/post.md" => post("post_published: true\npermalink: /new-url", "Edited") })
  end

  def test_renames_of_already_public_posts_are_ignored
    assert_empty detect({ "_blog_posts/old.md" => post },
                        { "_blog_posts/new/index.md" => post("post_published: true\ntitle: Edited") },
                        { "_blog_posts/new/index.md" => "_blog_posts/old.md" })
  end

  def test_renamed_draft_becoming_public_is_detected
    posts = detect({ "_blog_posts/old.md" => post("post_published: false") },
                   { "_blog_posts/new.md" => post },
                   { "_blog_posts/new.md" => "_blog_posts/old.md" })
    assert_equal 1, posts.length
  end

  def test_same_public_permalink_after_move_is_not_new
    original = post("post_published: true\npermalink: /stable/")
    assert_empty detect({ "_blog_posts/old.md" => original }, { "_blog_posts/new.md" => original })
  end

  def test_deleted_posts_are_ignored
    assert_empty detect({ "_blog_posts/deleted.md" => post }, {})
  end

  def test_entire_push_endpoints_are_used_not_only_last_commit
    posts = detect({}, "_blog_posts/earlier-commit.md" => post, "_blog_posts/merge-commit.md" => post)
    assert_equal 2, posts.length
    assert_equal [[BEFORE, AFTER]], @repository.ranges
    assert_equal [BEFORE, AFTER], @repository.checked
  end

  def test_zero_before_branch_creation_treats_public_posts_as_new
    posts = detect({ "_blog_posts/existing.md" => post },
                   { "_blog_posts/existing.md" => post }, {}, NewPostReminder::ZERO_SHA)
    assert_equal 1, posts.length
  end

  def test_front_matter_defaults_and_baseurl_and_custom_permalink
    config = CONFIG.sub("baseurl: ''", "baseurl: /portfolio").sub("post_published: false", "post_published: true")
    repo = FakeRepository.new(tree({}, config),
                              tree({ "_blog_posts/default.md" => post("permalink: /custom/") }, config))
    result = NewPostReminder::Detector.new(repo, scratch_parent: @scratch).detect(BEFORE, AFTER)
    assert_equal [{ "path" => "_blog_posts/default.md", "title" => "Untitled Blog Post",
                    "url" => "https://www.itstorque.com/portfolio/custom/" }], result["new_posts"]
  end

  def test_jekyll_excludes_and_hidden_files_are_honored
    config = CONFIG + "exclude:\n  - _blog_posts/excluded.md\n"
    repo = FakeRepository.new(tree({}, config),
                              tree({ "_blog_posts/excluded.md" => post, "_blog_posts/.hidden.md" => post }, config))
    assert_empty NewPostReminder::Detector.new(repo, scratch_parent: @scratch).detect(BEFORE, AFTER)["new_posts"]
  end

  def test_collection_without_output_is_not_public
    config = CONFIG.sub("output: true", "output: false")
    repo = FakeRepository.new(tree({}, config), tree({ "_blog_posts/post.md" => post }, config))
    assert_empty NewPostReminder::Detector.new(repo, scratch_parent: @scratch).detect(BEFORE, AFTER)["new_posts"]
  end

  def test_collections_directory_is_honored
    config = CONFIG + "collections_dir: content\n"
    repo = FakeRepository.new(tree({}, config), tree({ "content/_blog_posts/post.md" => post }, config))
    posts = NewPostReminder::Detector.new(repo, scratch_parent: @scratch).detect(BEFORE, AFTER)["new_posts"]
    assert_equal 1, posts.length
    assert_equal "https://www.itstorque.com/blog/post", posts.first["url"]
  end

  def test_future_posts_are_not_emitted_when_jekyll_future_is_false
    config = CONFIG.sub("future: true", "future: false")
    repo = FakeRepository.new(tree({}, config),
                              tree({ "_blog_posts/future.md" => post("post_published: true\ndate: 2999-01-01") }, config))
    assert_empty NewPostReminder::Detector.new(repo, scratch_parent: @scratch).detect(BEFORE, AFTER)["new_posts"]
  end

  def test_jekyll_excluded_invalid_files_are_not_read
    config = CONFIG + "exclude:\n  - _blog_posts/excluded.md\n"
    repo = FakeRepository.new(tree({}, config),
                              tree({ "_blog_posts/excluded.md" => "---\ninvalid front matter" }, config))
    assert_empty NewPostReminder::Detector.new(repo, scratch_parent: @scratch).detect(BEFORE, AFTER)["new_posts"]
  end

  def test_invalid_yaml_reports_revision_and_file_and_cleans_snapshot
    error = assert_raises(RuntimeError) { detect({}, "_blog_posts/broken.md" => post("title: [broken")) }
    assert_includes error.message, AFTER
    assert_includes error.message, "_blog_posts/broken.md"
    assert_empty Dir.children(@scratch)
  end

  def test_missing_front_matter_delimiter_fails_explicitly
    error = assert_raises(RuntimeError) { detect({}, "_blog_posts/broken.md" => "---\npost_published: true\n") }
    assert_includes error.message, "_blog_posts/broken.md"
    assert_includes error.message, "delimiter"
  end

  def test_invalid_config_is_not_silently_replaced_by_defaults
    repo = FakeRepository.new(tree, tree({}, "collections: [broken"))
    error = assert_raises(RuntimeError) do
      NewPostReminder::Detector.new(repo, scratch_parent: @scratch).detect(BEFORE, AFTER)
    end
    assert_includes error.message, AFTER
    assert_includes error.message, "_config.yml"
  end

  def test_historical_plugins_liquid_and_build_scripts_are_never_executed
    sentinel = File.join(@scratch, "executed")
    code = "File.write(#{sentinel.inspect}, 'bad')\n"
    config = CONFIG + "plugins:\n  - nonexistent_historical_plugin\nincremental: true\n"
    repo = FakeRepository.new(tree({}, config),
                              tree({ "_plugins/evil.rb" => code, "build.rb" => code,
                                     ".jekyll-metadata" => "not safe to deserialize",
                                     "_blog_posts/safe.md" => post("post_published: true", "{% include evil.rb %}") }, config))
    result = NewPostReminder::Detector.new(repo, scratch_parent: @scratch).detect(BEFORE, AFTER)
    assert_equal 1, result["new_posts"].length
    refute File.exist?(sentinel)
  end

  def test_symlink_metadata_is_rejected_not_followed
    repo = FakeRepository.new(tree, tree("_blog_posts/post.md" => post))
    original_entries = repo.method(:entries)
    repo.define_singleton_method(:entries) do |sha|
      original_entries.call(sha).map do |entry|
        entry["mode"] = "120000" if entry["path"] == "_blog_posts/post.md"
        entry
      end
    end
    error = assert_raises(RuntimeError) do
      NewPostReminder::Detector.new(repo, scratch_parent: @scratch).detect(BEFORE, AFTER)
    end
    assert_includes error.message, "symlinks"
  end

  def test_invalid_commit_sha_is_rejected_before_git
    error = assert_raises(RuntimeError) { detect({}, {}, {}, "--evil") }
    assert_includes error.message, "SHA"
    assert_empty @repository.checked
  end

  def test_repository_rename_parser_uses_nul_delimiters_and_full_range
    repo = NewPostReminder::Repository.new(Dir.pwd)
    calls = []
    repo.define_singleton_method(:git) do |*args|
      calls << args
      "M\0_config.yml\0R100\0_blog_posts/old name.md\0_blog_posts/new name.md\0D\0deleted.md\0"
    end
    assert_equal({ "_blog_posts/new name.md" => "_blog_posts/old name.md" }, repo.renames(BEFORE, AFTER))
    assert_includes calls.first, BEFORE
    assert_includes calls.first, AFTER
    assert_includes calls.first, "--no-ext-diff"
    assert_includes calls.first, "--no-textconv"
  end
end
