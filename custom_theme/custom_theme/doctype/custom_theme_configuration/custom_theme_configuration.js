// Copyright (c) 2026, Assimilate Technologies and contributors
// For license information, please see license.txt

frappe.ui.form.on("Custom Theme Configuration", {
    refresh(frm) {
        frm.set_df_property("theme_code", "hidden", 0);
        frm.refresh_field("theme_code");
        set_default_color_options(frm);
        setup_font_picker(frm);
    }
});

function set_default_color_options(frm) {
    frm.meta.fields
        .filter(df => df.fieldtype === "Color" && !df.hidden)
        .forEach(df => {
            const field = frm.fields_dict[df.fieldname];

            if (!field || !field.$input) {
                return;
            }

            // Show Default when no custom colour is selected.
            field.df.placeholder = __("Default");
            field.$input.attr("placeholder", __("Default"));

            if (!field.$wrapper.find(".ct-reset-color").length) {
                $("<button>", {
                    type: "button",
                    class: "btn btn-xs btn-default ct-reset-color",
                    text: __("Reset to Default")
                })
                .css({
                    marginTop: "6px"
                })
                .appendTo(field.$wrapper)
                .on("click", async function (event) {
                    event.preventDefault();
                    event.stopPropagation();

                    field.$wrapper.popover("hide");

                    await frm.set_value(df.fieldname, "");

                    field.refresh();
                });
            }
        });
}


// Searchable Font Family catalog
let ct_font_catalog_promise;

async function setup_font_picker(frm) {
    const base = "/assets/custom_theme/fonts/google_fonts/";

    try {
        if (!ct_font_catalog_promise) {
            ct_font_catalog_promise = Promise.all(
                ["catalog.json", "legacy_fonts.json"].map(
                    async file => {
                        const response = await fetch(base + file);

                        if (!response.ok) {
                            throw new Error("Font catalog unavailable");
                        }

                        return response.json();
                    }
                )
            ).then(lists => [
                "Default",
                ...Array.from(new Set(lists.flat()))
                    .filter(font => font !== "Default")
                    .sort((a, b) => a.localeCompare(b))
            ]).catch(error => {
                ct_font_catalog_promise = null;
                throw error;
            });
        }

        const fonts = await ct_font_catalog_promise;

        const field = frm.fields_dict.font_family;

        if (!field) return;

        field.set_data(fonts);

        setup_font_dropdown_click(field);

        field.$input.attr(
            "placeholder",
            __("Search font family...")
        );

    } catch (error) {
        console.error("Custom Theme Font Picker:", error);

        frappe.show_alert({
            message: __("Unable to load font catalog."),
            indicator: "red"
        });
    }
}


// Allow reopening the font dropdown with an existing selection.
function setup_font_dropdown_click(field) {
    if (!field.$input || !field.awesomplete) {
        return;
    }

    const input = field.$input;
    const autocomplete = field.awesomplete;

    input.off(".ctFontDropdown");

    input.on("click.ctFontDropdown", function () {
        if (this.disabled || this.readOnly) {
            return;
        }

        const currentValue = this.value;
        const originalFilter = autocomplete.filter;

        try {
            // Show available fonts without changing the selected value.
            autocomplete.filter = function () {
                return true;
            };

            autocomplete.evaluate();

            if (currentValue) {
                this.select();
            }

        } finally {
            // Restore native filtering for normal typing.
            autocomplete.filter = originalFilter;
        }
    });
}
