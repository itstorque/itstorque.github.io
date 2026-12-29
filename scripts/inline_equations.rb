# frozen_string_literal: true

require "cgi"
require "strscan"
require "nokogiri"

module InlineEquations
  SYMBOLS = {
    "alpha" => "\u03B1", "beta" => "\u03B2", "gamma" => "\u03B3",
    "delta" => "\u03B4", "epsilon" => "\u03B5", "varepsilon" => "\u03F5",
    "zeta" => "\u03B6", "eta" => "\u03B7", "theta" => "\u03B8",
    "vartheta" => "\u03D1", "iota" => "\u03B9", "kappa" => "\u03BA",
    "lambda" => "\u03BB", "mu" => "\u03BC", "nu" => "\u03BD",
    "xi" => "\u03BE", "pi" => "\u03C0", "rho" => "\u03C1",
    "sigma" => "\u03C3", "tau" => "\u03C4", "upsilon" => "\u03C5",
    "phi" => "\u03D5", "varphi" => "\u03C6", "chi" => "\u03C7",
    "psi" => "\u03C8", "omega" => "\u03C9", "Gamma" => "\u0393",
    "Delta" => "\u0394", "Theta" => "\u0398", "Lambda" => "\u039B",
    "Xi" => "\u039E", "Pi" => "\u03A0", "Sigma" => "\u03A3",
    "Phi" => "\u03A6", "Psi" => "\u03A8", "Omega" => "\u03A9",
    "times" => "\u00D7", "cdot" => "\u22C5", "otimes" => "\u2297",
    "pm" => "\u00B1", "mp" => "\u2213", "leq" => "\u2264",
    "le" => "\u2264", "geq" => "\u2265", "ge" => "\u2265",
    "neq" => "\u2260", "ne" => "\u2260", "sim" => "\u223C",
    "simeq" => "\u2243", "approx" => "\u2248", "in" => "\u2208",
    "notin" => "\u2209", "infty" => "\u221E", "to" => "\u2192",
    "rightarrow" => "\u2192", "leftarrow" => "\u2190", "partial" => "\u2202",
    "nabla" => "\u2207", "sum" => "\u2211", "prod" => "\u220F",
    "int" => "\u222B", "top" => "\u22A4", "bot" => "\u22A5", "circ" => "\u2218",
    "langle" => "\u27E8", "rangle" => "\u27E9", "lVert" => "\u2016",
    "rVert" => "\u2016", "Vert" => "\u2016", "|" => "\u2016",
    "mid" => "\u2009\u2223\u2009", "ldots" => "\u2026", "dots" => "\u2026",
    "," => "\u2009", ";" => "\u2002", "!" => "", " " => " ",
    "%" => "%", "$" => "$", "&" => "&", "_" => "_", "{" => "{", "}" => "}",
  }.freeze

  SCRIPT = ("A".."Z").zip([
    "\u{1D49C}", "\u212C", "\u{1D49E}", "\u{1D49F}", "\u2130", "\u2131",
    "\u{1D4A2}", "\u210B", "\u2110", "\u{1D4A5}", "\u{1D4A6}", "\u2112",
    "\u2133", "\u{1D4A9}", "\u{1D4AA}", "\u{1D4AB}", "\u{1D4AC}", "\u211B",
    "\u{1D4AE}", "\u{1D4AF}", "\u{1D4B0}", "\u{1D4B1}", "\u{1D4B2}",
    "\u{1D4B3}", "\u{1D4B4}", "\u{1D4B5}",
  ]).to_h.freeze

  DOUBLE_STRUCK = ("A".."Z").zip([
    "\u{1D538}", "\u{1D539}", "\u2102", "\u{1D53B}", "\u{1D53C}", "\u{1D53D}",
    "\u{1D53E}", "\u210D", "\u{1D540}", "\u{1D541}", "\u{1D542}", "\u{1D543}",
    "\u{1D544}", "\u2115", "\u{1D546}", "\u2119", "\u211A", "\u211D",
    "\u{1D54A}", "\u{1D54B}", "\u{1D54C}", "\u{1D54D}", "\u{1D54E}",
    "\u{1D54F}", "\u{1D550}", "\u2124",
  ]).to_h.freeze

  class Parser
    def initialize(tex)
      @scanner = StringScanner.new(tex)
    end

    def expression(group = false)
      result = +""
      until @scanner.eos?
        if @scanner.peek(1) == "}"
          raise "Unexpected closing brace in inline equation" unless group
          @scanner.getch
          return result
        end
        result << atom
      end
      raise "Missing closing brace in inline equation" if group
      result
    end

    private

    def argument
      @scanner.skip(/\s*/)
      raise "Missing argument in inline equation" if @scanner.eos?
      atom
    end

    def atom
      character = @scanner.getch
      case character
      when "{"
        expression(true)
      when "_", "^"
        tag = character == "_" ? "sub" : "sup"
        "<#{tag}>#{argument}</#{tag}>"
      when "\\"
        command
      when "-"
        "\u2212"
      when "'"
        "\u2032"
      when "%"
        @scanner.skip(/[^\n]*/)
        ""
      else
        CGI.escapeHTML(character)
      end
    end

    def command
      word = @scanner.scan(/[A-Za-z]+/)
      name = word || @scanner.getch
      @scanner.skip(/\s*/) if word
      return CGI.escapeHTML(SYMBOLS.fetch(name)) if SYMBOLS.key?(name)
      case name
      when "left", "right", "big", "Big", "bigl", "bigr", "Bigl", "Bigr"
        @scanner.skip(/\s*/)
        @scanner.getch if @scanner.peek(1) == "."
        ""
      when "mathcal", "mathbb"
        alphabet = name == "mathcal" ? SCRIPT : DOUBLE_STRUCK
        argument.gsub(/[A-Z]/) { |letter| alphabet.fetch(letter) }
      when "mathrm", "operatorname", "text", "mathop"
        "<span style=\"font-style:normal\">#{argument}</span>"
      when "mathbf", "boldsymbol"
        "<strong>#{argument}</strong>"
      when "mathit"
        "<i>#{argument}</i>"
      when "sqrt"
        value = argument
        "\u221A#{value.length == 1 ? value : "(#{value})"}"
      when "frac", "tfrac", "dfrac"
        numerator = argument
        denominator = argument
        "<sup>#{numerator}</sup>\u2044<sub>#{denominator}</sub>"
      when "Pr", "sin", "cos", "tan", "log", "ln", "exp", "min", "max", "det"
        "<span style=\"font-style:normal\">#{name}</span>"
      else
        raise "Unsupported inline LaTeX command: \\#{name}"
      end
    end
  end

  def self.render(tex)
    body = Parser.new(tex).expression
    "<span class=\"newsletter-inline-math\" style=\"font-family:serif;font-style:italic\">#{body}</span>"
  end

  def self.escaped?(text, position)
    count = 0
    cursor = position - 1
    while cursor >= 0 && text[cursor] == "\\"
      count += 1
      cursor -= 1
    end
    count.odd?
  end

  def self.convert_text(text)
    output = +""
    start = 0
    position = 0
    converted = false
    while position < text.length
      delimiter = if text[position, 2] == "\\(" && !escaped?(text, position)
                    ["\\(", "\\)"]
                  elsif text[position] == "$" && (position.zero? || text[position - 1] != "$") &&
                        text[position + 1] != "$" && !escaped?(text, position)
                    ["$", "$"]
                  end
      unless delimiter
        position += 1
        next
      end
      opening, closing = delimiter
      finish = position + opening.length
      loop do
        finish = text.index(closing, finish)
        break unless finish
        if escaped?(text, finish)
          finish += closing.length
          next
        end
        if closing == "$"
          valid = finish > position + 1 && text[finish - 1] !~ /\s|\$/ &&
            text[finish + 1].to_s !~ /\d|\$/
          finish = nil unless valid
        end
        break
      end
      unless finish
        position += opening.length
        next
      end
      output << CGI.escapeHTML(text[start...position])
      output << render(text[(position + opening.length)...finish])
      start = position = finish + closing.length
      converted = true
    end
    return nil unless converted
    output << CGI.escapeHTML(text[start..-1])
  end

  def self.convert(fragment)
    fragment.xpath(".//text()").each do |node|
      next if node.ancestors.any? do |parent|
        %w[code pre script style].include?(parent.name) ||
          (parent["class"].to_s.split & %w[buttondown-block-math newsletter-inline-math]).any?
      end
      html = convert_text(node.content)
      node.replace(Nokogiri::HTML.fragment(html)) if html
    end
    fragment
  end
end
