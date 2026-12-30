// Copyright (c) 2026, Assimilate Technologies and contributors
// For license information, please see license.txt

frappe.ui.form.on("Custom Theme Configuration", {
    refresh(frm) {
        frm.set_df_property("theme_code", "hidden", 0);
        frm.refresh_field("theme_code");
        set_default_color_options(frm);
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
