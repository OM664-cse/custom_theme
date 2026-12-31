frappe.pages["custom-theme"].on_page_load = function (wrapper) {
    const page = frappe.ui.make_app_page({
        parent: wrapper,
        title: __("Custom Theme"),
        single_column: true
    });

    const container = $("<div>")
        .css({
            display: "grid",
            gridTemplateColumns:
                "repeat(auto-fit, minmax(240px, 1fr))",
            gap: "20px",
            padding: "20px 0"
        })
        .appendTo(page.main);

    async function renderThemes() {
        container.empty();

        const themes = await window.custom_theme.getThemes();

        const response = await frappe.call({
            method: "custom_theme.api.get_theme_preference",
            type: "GET"
        });

        const selected = response.message || "default";

        if (!themes.length) {
            $("<p>")
                .text(__("No enabled themes found."))
                .appendTo(container);

            return;
        }

        themes.forEach(theme => {
            const card = $("<div>")
                .css({
                    border: "1px solid var(--border-color)",
                    background: "var(--card-bg)",
                    borderRadius: "12px",
                    padding: "20px"
                })
                .appendTo(container);

            const preview = $("<div>")
                .css({
                    display: "flex",
                    height: "100px",
                    borderRadius: "8px",
                    overflow: "hidden",
                    marginBottom: "16px"
                })
                .appendTo(card);

            const colors = [
                theme.background_color,
                theme.navbar_color,
                theme.primary_color,
                theme.sidebar_color
            ];

            colors.forEach(color => {
                $("<div>")
                    .css({
                        background: color,
                        flex: 1
                    })
                    .appendTo(preview);
            });

            $("<h4>")
                .text(theme.theme_name)
                .appendTo(card);

            

            $("<p>")
                .addClass("text-muted")
                .text(
                    __("Base Theme") + ": " +
                    theme.base_theme
                )
                .appendTo(card);

            const isApplied = selected === theme.theme_code;

            if (isApplied) {
                $("<p>")
                    .addClass("indicator-pill green")
                    .text(__("Currently Applied"))
                    .appendTo(card);
            }

            $("<button>")
                .addClass("btn btn-primary")
                .text(isApplied ? __("Applied") : __("Apply Theme"))
                .prop("disabled", isApplied)
                .appendTo(card)
                .on("click", async function () {
                    const button = $(this);

                    button.prop("disabled", true);

                    try {
                        await window.custom_theme.save(
                            theme.theme_code
                        );

                        frappe.show_alert({
                            message: __("Theme applied"),
                            indicator: "green"
                        });

                        await renderThemes();
                    } catch (error) {
                        console.error(error);

                        frappe.msgprint(
                            __("Unable to apply theme.")
                        );
                    } finally {
                        button.prop("disabled", false);
                    }
                });
        });
    }

    page.set_primary_action(
        __("Refresh Themes"),
        () => renderThemes().catch(console.error)
    );

    page.set_secondary_action(
        __("Reset to Default"),
        async function () {
            await window.custom_theme.reset();
            await renderThemes();

            frappe.show_alert({
                message: __("Default theme restored"),
                indicator: "green"
            });
        }
    );

    wrapper.refresh_themes = renderThemes;
    renderThemes().catch(console.error);
};

frappe.pages["custom-theme"].on_page_show = function (wrapper) {
    wrapper.refresh_themes?.().catch(console.error);
};
