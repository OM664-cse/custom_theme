(() => {
    "use strict";

    const root = document.documentElement;

    const colorMap = {
        primary_color: "--ct-primary",
        background_color: "--ct-background",
        card_background: "--ct-card",
        navbar_color: "--ct-navbar",
        sidebar_color: "--ct-sidebar",
        text_color: "--ct-text",
        border_color: "--ct-border",
        input_background: "--ct-input"
    };


    const buttonColorMap = {
        primary_button_color: "--ct-button-bg",
        button_text_color: "--ct-button-text",
        button_border_color: "--ct-button-border",
        button_hover_color: "--ct-button-hover",
    };

    const allowedFonts = ["Inter", "Arial", "Roboto", "Poppins", "Open Sans", "Verdana", "Georgia", "Tahoma", "Times New Roman"];
    const allowedSizes = ["10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20"];

    function applyTypography(theme) {
        const family = String(theme.font_family || "").trim();
        const size = String(theme.font_size || "").trim();

        if (allowedFonts.includes(family)) {
            root.style.setProperty(
                "--ct-font-family",
                JSON.stringify(family) + ", sans-serif"
            );
        }

        if (allowedSizes.includes(size)) {
            root.style.setProperty(
                "--ct-font-size",
                size + "px"
            );
        }
    }

    const childTableColorMap = {
        child_table_header_color: "--ct-child-header-bg",
        child_table_header_text_color: "--ct-child-header-text",
        child_table_border_color: "--ct-child-border",
        child_table_row_hover_color: "--ct-child-hover",
    };

    const listColorMap = {
    "filter_background": "--ct-filter-bg",
    "filter_text_color": "--ct-filter-text",
    "filter_border_color": "--ct-filter-border",
    "table_header_color": "--ct-list-header-bg",
    "table_header_text_color": "--ct-list-header-text",
    "table_border_color": "--ct-list-border",
    "table_row_hover_color": "--ct-list-hover",
    "dropdown_highlight_color": "--ct-dropdown-highlight"
};

    const formColorMap = {
    "field_text_color": "--ct-field-text",
    "field_border_color": "--ct-field-border",
    "active_tab_text_color": "--ct-active-tab-text",
    "timeline_background_color": "--ct-timeline-bg",
    "timeline_text_color": "--ct-timeline-text",
    "comment_background_color": "--ct-comment-bg",
    "comment_border_color": "--ct-comment-border"
};


    const panelColorMap = {
        sidebar_text_color: "--ct-panel-text",
        icon_color: "--ct-panel-icon",
        active_sidebar_color: "--ct-active-menu-bg",
        active_sidebar_text_color: "--ct-active-menu-text"
    };

    const nativeColorMap = {
        primary_color: "--btn-primary",
        background_color: "--bg-color",
        card_background: "--card-bg",
        navbar_color: "--navbar-bg",
        sidebar_color: "--surface-sidebar",
        text_color: "--text-color",
        border_color: "--border-color",
        input_background: "--control-bg"
    };

    function toHex(value) {
        const canvas = document.createElement("canvas");
        canvas.width = 1;
        canvas.height = 1;

        const context = canvas.getContext("2d");

        if (!CSS.supports("color", value)) {
            throw new Error("Invalid native color: " + value);
        }

        context.fillStyle = value;
        context.fillRect(0, 0, 1, 1);

        const rgb = context.getImageData(0, 0, 1, 1).data;

        return "#" + Array.from(rgb.slice(0, 3))
            .map(value => value.toString(16).padStart(2, "0"))
            .join("");
    }

    function resolveThemeColors(theme) {
        const computed = getComputedStyle(root);
        const resolved = { ...theme };

        for (const [field, variable] of Object.entries(nativeColorMap)) {
            if (field !== "border_color" && field !== "background_color" && validColor(theme[field])) {
                continue;
            }

            const native = computed
                .getPropertyValue(variable)
                .trim();

            resolved[field] = toHex(native);
        }

        return resolved;
    }

    function validColor(value) {
        return typeof value === "string" &&
            /^#[0-9a-fA-F]{6}$/.test(value);
    }

    function contrastColor(hex) {
        const rgb = [1, 3, 5].map(index => {
            const value = parseInt(
                hex.slice(index, index + 2), 16
            ) / 255;

            return value <= 0.04045
                ? value / 12.92
                : Math.pow((value + 0.055) / 1.055, 2.4);
        });

        const luminance =
            0.2126 * rgb[0] +
            0.7152 * rgb[1] +
            0.0722 * rgb[2];

        return luminance > 0.179
            ? "#000000"
            : "#ffffff";
    }

    let originalNativeTheme = null;

    function applyBaseTheme(theme) {
        const mode = String(theme.base_theme || "")
            .trim().toLowerCase();

        if (!["light", "dark"].includes(mode)) {
            return;
        }

        originalNativeTheme = {
            mode: root.getAttribute("data-theme-mode"),
            theme: root.getAttribute("data-theme")
        };

        root.setAttribute("data-theme-mode", mode);
        frappe.ui.set_theme(mode);
    }

    function restoreNativeTheme() {
        if (!originalNativeTheme) return;

        const previous = originalNativeTheme;
        originalNativeTheme = null;

        if (previous.mode === null) {
            root.removeAttribute("data-theme-mode");
        } else {
            root.setAttribute("data-theme-mode", previous.mode);
        }

        frappe.ui.set_theme(
            previous.mode ? undefined : previous.theme
        );
    }



    window.custom_theme = {
        async getThemes() {
            const response = await frappe.call({
                method: "custom_theme.api.get_available_themes",
                type: "GET"
            });

            return response.message || [];
        },

        clear() {
            window.custom_theme_icons?.clear();
            root.removeAttribute("data-custom-theme");
            root.style.removeProperty("--ct-font-family");
            root.style.removeProperty("--ct-font-size");

            Object.values({...colorMap, ...buttonColorMap, ...listColorMap, ...childTableColorMap, ...formColorMap, ...panelColorMap}).forEach(variable => {
                root.style.removeProperty(variable);
            });

            root.style.removeProperty("--ct-primary-text");
            root.style.removeProperty("--ct-navbar-text");
            root.style.removeProperty("--ct-sidebar-text");
            root.style.removeProperty("--ct-color-scheme");
            restoreNativeTheme();
        },

        validate(theme) {
            if (!theme) {
                throw new Error("Theme configuration not found.");
            }

            for (const field of Object.keys({...colorMap, ...buttonColorMap, ...listColorMap, ...childTableColorMap, ...formColorMap, ...panelColorMap})) {
                if (
                    theme[field] !== null &&
                    theme[field] !== undefined &&
                    theme[field] !== "" &&
                    !validColor(theme[field])
                ) {
                    throw new Error(
                        `Invalid theme color: ${field}`
                    );
                }
            }
        },

        apply(theme) {
            if (theme === "default") {
                this.clear();
                return;
            }

            this.validate(theme);
            this.clear();

            applyBaseTheme(theme);

            theme = resolveThemeColors(theme);

            applyTypography(theme);

            Object.entries(colorMap).forEach(
                ([field, variable]) => {
                    root.style.setProperty(
                        variable,
                        theme[field]
                    );
                }
            );

            Object.entries({...buttonColorMap, ...listColorMap, ...childTableColorMap, ...formColorMap, ...panelColorMap}).forEach(
                ([field, variable]) => {
                    if (validColor(theme[field])) {
                        root.style.setProperty(
                            variable,
                            theme[field]
                        );
                    }
                }
            );

            root.style.setProperty(
                "--ct-primary-text",
                contrastColor(theme.primary_color)
            );

            root.style.setProperty(
                "--ct-navbar-text",
                (
                    /^#[0-9a-f]{6}$/i.test(theme.navbar_text_color || "")
                        ? theme.navbar_text_color
                        : contrastColor(theme.navbar_color)
                )
            );

            root.style.setProperty(
                "--ct-sidebar-text",
                contrastColor(theme.sidebar_color)
            );

            root.style.setProperty(
                "--ct-color-scheme",
                String(theme.base_theme).toLowerCase() === "dark"
                    ? "dark"
                    : "light"
            );

            root.setAttribute(
                "data-custom-theme",
                theme.theme_code
            );

            window.custom_theme_icons?.apply(theme).catch(console.error);
        },

        async save(themeCode) {
            let theme = "default";

            if (themeCode !== "default") {
                const themes = await this.getThemes();

                theme = themes.find(
                    item => item.theme_code === themeCode
                );

                this.validate(theme);
            }

            await frappe.call({
                method: "custom_theme.api.save_theme_preference",
                type: "POST",
                args: {
                    theme: themeCode
                }
            });

            this.apply(theme);
        },

        async load() {
            const response = await frappe.call({
                method: "custom_theme.api.get_theme_preference",
                type: "GET"
            });

            const selected = response.message || "default";

            if (selected === "default") {
                this.clear();
                return;
            }

            const themes = await this.getThemes();

            const theme = themes.find(
                item => item.theme_code === selected
            );

            this.apply(theme || "default");
        },

        reset() {
            return this.save("default");
        }
    };

    $(document).on("app_ready", function () {
        window.custom_theme.load().catch(console.error);
    });
})();
