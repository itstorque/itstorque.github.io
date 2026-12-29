# frozen_string_literal: true

require "minitest/autorun"
require "tmpdir"
require "fileutils"
require_relative "../scripts/newsletter_content"

class NewsletterContentTest < Minitest::Test
  def test_full_jekyll_content_without_layout_or_front_matter
    Dir.mktmpdir("newsletter-content-") do |root|
      File.write(File.join(root, "_config.yml"), <<~YAML)
        url: https://www.itstorque.com
        collections:
          blog_posts:
            output: true
            permalink: /blog/:path
      YAML
      FileUtils.mkdir_p(File.join(root, "_blog_posts"))
      FileUtils.mkdir_p(File.join(root, "_layouts"))
      File.write(File.join(root, "_layouts", "blog.html"), "LAYOUT DUCK BAR {{ content }}")
      File.write(File.join(root, "_blog_posts", "post.md"), <<~POST)
        ---
        title: Post title
        layout: blog
        post_published: true
        ---
        ## Full post

        {{ site.url }} and **all the content**.

        ![Figure](assets/figure.png)

        [Section](#full-post)
      POST
      manifest = { "new_posts" => [{ "path" => "_blog_posts/post.md", "url" => "https://www.itstorque.com/blog/post/" }] }
      result = NewsletterContent.populate(manifest, root: root)
      body = result["new_posts"].first.fetch("body")
      assert_includes body, "<strong>all the content</strong>"
      assert_includes body, "https://www.itstorque.com"
      assert_includes body, 'src="https://www.itstorque.com/blog/post/assets/figure.png"'
      assert_includes body, 'href="#newsletter-post-1-full-post"'
      refute_includes body, "LAYOUT DUCK BAR"
      refute_includes body, "post_published:"
      File.write(File.join(root, "_blog_posts", "post.md"), "---\npost_published: false\n---\nHidden")
      assert_raises(RuntimeError) { NewsletterContent.populate(manifest, root: root) }
    end
  end

  def test_email_links_images_and_anchors
    html = '<h2 id="section">Section</h2><a href="#section">Jump</a>' \
      '<img src="assets/chart.svg"><a href="/blog">Blog</a><a href="mailto:hi@example.com">Email</a>'
    body = NewsletterContent.email_html(html, "https://www.itstorque.com/blog/post/", "post")
    assert_includes body, 'id="post-section"'
    assert_includes body, 'href="#post-section"'
    assert_includes body, 'src="https://www.itstorque.com/blog/post/assets/chart.svg"'
    assert_includes body, 'href="https://www.itstorque.com/blog"'
    assert_includes body, 'href="mailto:hi@example.com"'
  end

  def test_math_survives_without_executable_scripts
    content = '<script type="math/tex; mode=display">a \lt b</script>' \
      '<script type="math/tex">Z_1</script><script>alert("no")</script>' \
      '<p onclick="alert(1)">Text</p><style>body { display: none; }</style>'
    body = NewsletterContent.email_html(content, "https://www.itstorque.com/blog/post/", "post")
    assert_includes body, '<div class="buttondown-block-math">a \lt b</div>'
    assert_includes body, "<code>$Z_1$</code>"
    refute_includes body, "<script"
    refute_includes body, "onclick"
    refute_includes body, "<style"
    assert_includes body, "<p>Text</p>"
  end

  def test_unsafe_urls_are_rejected
    %w[javascript:alert(1) https://user:password@example.com/].each do |url|
      assert_raises(RuntimeError) do
        NewsletterContent.email_html(%(<a href="#{url}">Bad</a>), "https://www.itstorque.com/blog/post/", "post")
      end
    end
  end

  def test_empty_manifest_does_not_require_a_site
    manifest = { "new_posts" => [] }
    assert_equal manifest, NewsletterContent.populate(manifest, root: "/nonexistent")
  end
end
