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
    assert_includes body, "Z<sub>1</sub>"
    refute_includes body, "$Z_1$"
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

  def test_unicode_symbols_and_grouped_subscripts_and_superscripts
    body = NewsletterContent.email_html(
      '<p>$\lambda=1-\langle u_+,u_-\rangle$ and $(\operatorname{Id}_2+W_c^\top W_c)^{-1}$.</p>',
      "https://www.itstorque.com/blog/post/", "post"
    )
    assert_includes body, "\u03BB=1\u2212\u27E8u<sub>+</sub>,u<sub>\u2212</sub>\u27E9"
    assert_includes body, 'font-style:normal">Id</span><sub>2</sub>'
    assert_includes body, "W<sub>c</sub><sup>\u22A4</sup>"
    assert_includes body, "<sup>\u22121</sup>"
    assert_equal 2, Nokogiri::HTML.fragment(body).css(".newsletter-inline-math").length
    refute_includes body, "$"
    refute_includes body, "\\lambda"
  end

  def test_mathematical_alphabets_roots_fractions_and_parenthesis_delimiters
    body = NewsletterContent.email_html(
      '<p>$\mathcal N(0,1)$; $\mathbb E\left[Y\mid H=h\right]$; \((Z,CZ)/\sqrt{2}\); $\frac{a}{b}$.</p>',
      "https://www.itstorque.com/blog/post/", "post"
    )
    assert_includes body, "\u{1D4A9}(0,1)"
    assert_includes body, "\u{1D53C}[Y\u2009\u2223\u2009H=h]"
    assert_includes body, "(Z,CZ)/\u221A2"
    assert_includes body, "<sup>a</sup>\u2044<sub>b</sub>"
  end

  def test_display_equations_code_currency_and_escaped_dollars_are_unchanged
    display = "% <![CDATA[\nW=\\begin{pmatrix}1&0\\\\0&1\\end{pmatrix}. %]]>"
    body = NewsletterContent.email_html(
      %(<script type="math/tex; mode=display">#{display}</script>) +
      '<p>Costs $5 and $10. Escaped \$Z_1\$.</p><code>$Z_1$</code><pre>$\lambda$</pre>',
      "https://www.itstorque.com/blog/post/", "post"
    )
    fragment = Nokogiri::HTML.fragment(body)
    assert_equal display, fragment.at_css(".buttondown-block-math").text
    assert_includes fragment.at_css("p").text, 'Costs $5 and $10. Escaped \$Z_1\$.'
    assert_equal "$Z_1$", fragment.at_css("code").text
    assert_equal '$\lambda$', fragment.at_css("pre").text
    assert_empty fragment.css(".newsletter-inline-math")
  end

  def test_inline_equations_are_safe_and_invalid_commands_are_explicit
    fragment = Nokogiri::HTML.fragment(InlineEquations.render('x<y & "<script>"'))
    assert_empty fragment.css("script")
    assert_includes fragment.text, 'x<y & "<script>"'
    assert_raises(RuntimeError) { InlineEquations.render('\unknown{x}') }
    assert_raises(RuntimeError) { InlineEquations.render('x^{2') }
    assert_raises(RuntimeError) { InlineEquations.render('x}') }
    assert_raises(RuntimeError) { InlineEquations.render('x^') }
  end

  def test_whole_text_nodes_degrees_and_text_spacing
    body = NewsletterContent.email_html(
      '<p>$F_1$</p><p>$45^\circ$</p><p>$\text{active pair}$</p>',
      "https://www.itstorque.com/blog/post/", "post"
    )
    assert_includes body, "F<sub>1</sub>"
    assert_includes body, "45<sup>\u2218</sup>"
    assert_includes body, 'font-style:normal">active pair</span>'
    assert_equal 3, Nokogiri::HTML.fragment(body).css(".newsletter-inline-math").length
    refute_includes body, "$"
  end

  def test_currency_is_not_swallowed_by_a_later_equation
    body = NewsletterContent.email_html(
      '<p>Costs $5 and $10, while $Z_1$ is a variable.</p>',
      "https://www.itstorque.com/blog/post/", "post"
    )
    fragment = Nokogiri::HTML.fragment(body)
    assert_includes fragment.text, "Costs $5 and $10, while Z1 is a variable."
    assert_equal 1, fragment.css(".newsletter-inline-math").length
    assert_equal "Z1", fragment.at_css(".newsletter-inline-math").text
    assert_equal "1", fragment.at_css("sub").text
  end
end
