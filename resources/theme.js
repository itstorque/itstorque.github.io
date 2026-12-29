function setThemeCookie(current_theme) {
	const cookieName = "site_theme";
	const default_expiration = 3600000*24*350 // 350 days
	var today = new Date();
	var expire = new Date();

	expire.setTime(today.getTime() + default_expiration);
	if (current_theme === 'duck_mode') {
		const previous = readCookie(cookieName) || 'dark_pistachio';
		if (previous !== 'duck_mode') {
			document.cookie = 'site_theme_before_duck=' + previous
				+ ';expires=' + expire.toGMTString() + ';path=/;SameSite=Lax';
		}
	}
	document.cookie = cookieName+"="+current_theme
		+ ";expires="+expire.toGMTString()+";path=/;";
	if (is_duck_mode_unlocked()) {
		document.cookie = 'site_duck_unlocked=1;expires=' + expire.toGMTString() + ';path=/;SameSite=Lax';
	}
}
	
function readCookie(name) {
	const prefix = name + '=';
	const entry = document.cookie.split(';').map(cookie => cookie.trim()).find(cookie => cookie.startsWith(prefix));
	return entry ? entry.slice(prefix.length) : null;
}

function readThemeCookie() {
	const theme = readCookie('site_theme') || 'dark_pistachio';
	if (theme === 'duck_mode') {
		if (!is_duck_mode_unlocked()) return 'dark_pistachio';
		if (!theme_initialized && window.performance?.getEntriesByType('navigation')[0]?.type === 'reload') {
			const previous = readCookie('site_theme_before_duck');
			return previous && previous !== 'duck_mode' ? previous : 'dark_pistachio';
		}
	}
	return theme;
}

var theme_initialized = false;
var duck_mode_unlocked = false;
function is_duck_mode_unlocked() {
	return duck_mode_unlocked || readCookie('site_duck_unlocked') === '1';
}

// Theme and unlock cookies last 350 days; refresh restores the pre-Duck theme.
// The classic script declaration exposes window.activateDuckMode() to the paintbrush.
function activateDuckMode() {
	duck_mode_unlocked = true;
	set_theme('duck_mode', true);
	return 'duck_mode';
}
	
function loadTheme() {
	const now = Date.now();
	const previousVisit = readCookie('site_last_visit');
	const lastVisit = Number(previousVisit);
	const options = get_theme_options();
	const savedTheme = readThemeCookie();
	const savedOption = options.find(option => option.name === savedTheme && (option.mode === 'light' || option.mode === 'dark'));
	const mode = savedOption ? savedOption.mode : 'dark';
	let theme = savedOption ? savedOption.name : 'dark_pistachio';
	if (theme !== 'duck_mode' && (!previousVisit || !Number.isFinite(lastVisit) || lastVisit > now || now - lastVisit > 24 * 60 * 60 * 1000)) {
		const choices = options.filter(option => option.name !== 'duck_mode' && option.mode === mode && option.name !== theme);
		if (choices.length) theme = choices[Math.floor(Math.random() * choices.length)].name;
	}
	set_theme(theme, true);
	document.cookie = 'site_last_visit=' + now + ';max-age=' + (350 * 24 * 60 * 60) + ';path=/;SameSite=Lax';
	return theme;
}

function swap_theme(mode) {
	const current_theme = document.documentElement.dataset.theme;
	const filtered_mode = mode === 'dark' || mode === 'light' ? mode : null;
	const themes = get_theme_options()
		.filter(option => option.name !== 'duck_mode' && (!filtered_mode || option.mode === filtered_mode) && option.name !== current_theme)
		.map(option => option.name);
	if (themes.length === 0) return current_theme;

	css_stylesheet_counter += 1
	var theme = themes[Math.floor(Math.random()*themes.length)];
	
	set_theme(theme);
	
	if (css_stylesheet_counter > CSS_STYLESHEET_COUNTER_SWITCH) {
		colors_dev_mode(theme);
	}
	
	return theme

}
	
theme_swap_anim_process = false
function apply_theme(theme) {
	document.documentElement.dataset.theme = theme;
	const code_theme = getComputedStyle(document.body).getPropertyValue('--code-theme').trim();
	const light_code_theme = document.getElementById("code_rouge_styling_light");
	const dark_code_theme = document.getElementById("code_rouge_styling_dark");
	if (light_code_theme) {
		light_code_theme.disabled = !(code_theme == "light")
	}
	if (dark_code_theme) {
		dark_code_theme.disabled = !(code_theme == "dark")
	}
}

function set_theme(theme, skip_anim=false) {
	console.log("Changing theme to " + theme)
	setThemeCookie(theme)
	apply_theme(theme)
	theme_initialized = true;
	document.dispatchEvent(new CustomEvent('site-theme-change', { detail: { theme } }));
	if (!skip_anim) {
		theme_swap_button = document.getElementById("next_theme");
		theme_swap_indicator = document.getElementById("theme_swap_indicator");
	
		theme_swap_button.classList.add("animation");
		theme_swap_indicator.classList.add("animation");
		
		if (theme_swap_anim_process) {
			clearTimeout(theme_swap_anim_process)
		}
		theme_swap_anim_process = setTimeout(() => {
			theme_swap_button.classList.remove("animation");
			theme_swap_indicator.classList.remove("animation");
		}, 500);
	}
	
}
	
function manual_set_theme(theme) {
	var themes = get_themes();
	var current_theme = "default";

	document.body.classList.forEach((existingClass) => {
		if (themes.includes(existingClass)) {
			document.body.classList.remove(existingClass);
			current_theme = existingClass
		}
	});

	set_theme(theme);
	colors_dev_mode(theme);
}
	
function get_theme_options() {
	if (css_color_stylesheet == false) {
		Array.prototype.some.call(document.styleSheets, function(sheet) {
			if (sheet.href && sheet.href.split('?')[0].split('/').pop() == "colors.css") {
				css_color_stylesheet = sheet
				return true;
			}
		})
	} 

	if (css_color_stylesheet == false) {
		return []
	}

	const options = new Map();
	Array.prototype.forEach.call(css_color_stylesheet.cssRules, function(rule) {
		if (!rule.selectorText || !rule.style) return;
		const mode = rule.style.getPropertyValue('--code-theme').trim();
		const pattern = /data-theme\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\]\s,]+))/g;
		let match;
		while ((match = pattern.exec(rule.selectorText)) !== null) {
			const name = match[1] || match[2] || match[3];
			if (!options.has(name)) options.set(name, { name, mode: '' });
			if (mode === 'dark' || mode === 'light') options.get(name).mode = mode;
		}
	});
	return Array.from(options.values()).filter(option => option.name !== 'duck_mode' || is_duck_mode_unlocked());
}

function get_themes() {
	return get_theme_options().map(option => option.name);

}
	
function colors_dev_mode(current_theme) {

	themes = get_themes()

	themes_dev_div = document.getElementById("themes_dev_div")

	innerHTML = "<h3>🪄 Available Themes:</h3> <ul>"

	themes.forEach((theme_name) => {

		tag = current_theme == theme_name ? " (current)" : ""

		innerHTML +=
		"<li><a onclick='manual_set_theme(\"" + theme_name + "\")'>" + theme_name + tag + "</a></li>";

	})

	innerHTML += "</ul><br/>"

	if (themes_dev_div.innerHTML.trim() == "") {
		document.body.scrollTop = document.documentElement.scrollTop = 0;
	}

	themes_dev_div.innerHTML = innerHTML

}
