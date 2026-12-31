frappe.pages["login-page-themes"].on_page_load = function (wrapper) {
    const page = frappe.ui.make_app_page({
        parent: wrapper,
        title: "Login Page Themes",
        single_column: true
    });

    const grid = $("<div>").css({
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
        gap: "20px",
        padding: "20px 0"
    }).appendTo(page.main);

    const api = "custom_theme.login_theme.";

    async function call(method, args = {}, type = "GET") {
        const response = await frappe.call({
            method: api + method,
            args,
            type
        });

        return response.message;
    }

    function preview(theme, parent) {
        const box = $("<div>").css({
            display: "flex",
            height: "180px",
            overflow: "hidden",
            borderRadius: "10px",
            background: "#edf1f7"
        }).appendTo(parent);

        const brand = $("<div>").css({
            width: "56%",
            padding: "15px",
            color: theme.heading_colour,
            background: `linear-gradient(145deg,
                ${theme.background_start},
                ${theme.background_end})`
        }).appendTo(box);

        $("<img>").attr("src", theme.company_logo).css({
            width: "65px",
            height: "45px",
            objectFit: "contain"
        }).appendTo(brand);

        $("<h5>").text("Welcome to").css({
            color: theme.heading_colour,
            marginTop: "15px"
        }).appendTo(brand);

        $("<strong>").text("Assimilate Technologies")
            .css("color", theme.accent_colour)
            .appendTo(brand);

        const right = $("<div>").css({
            width: "44%",
            padding: "12px",
            display: "flex",
            alignItems: "center"
        }).appendTo(box);

        const card = $("<div>").css({
            width: "100%",
            padding: "12px",
            borderRadius: "8px",
            background: theme.card_background,
            color: theme.card_text
        }).appendTo(right);

        $("<div>").text("Sign In").css({
            textAlign: "center",
            fontWeight: "bold",
            marginBottom: "10px"
        }).appendTo(card);

        ["Email", "Password"].forEach(label => {
            $("<div>").text(label).css({
                fontSize: "9px",
                padding: "5px",
                marginBottom: "7px",
                borderRadius: "4px",
                background: theme.input_background,
                color: theme.input_text,
                border: `1px solid ${theme.input_border}`
            }).appendTo(card);
        });

        $("<div>").text("Sign In").css({
            textAlign: "center",
            fontSize: "10px",
            padding: "6px",
            borderRadius: "4px",
            color: theme.button_text,
            background: `linear-gradient(100deg,
                ${theme.button_start}, ${theme.button_end})`
        }).appendTo(card);
    }

    function makeCard() {
        return $("<div>").css({
            padding: "16px",
            border: "1px solid var(--border-color)",
            background: "var(--card-bg)",
            borderRadius: "12px"
        }).appendTo(grid);
    }

    let rendering = false;

    async function render() {
        if (rendering) return;
        rendering = true;

        try {
        const [themes, preference] = await Promise.all([
            call("get_themes"),
            call("get_preference")
        ]);

        grid.empty();

        const selected = preference === "default"
            ? "corporate-blue"
            : preference;

        themes.forEach(theme => {
            const card = makeCard();
            const applied = selected === theme.value;

            preview(theme, card);

            $("<h4>").text(theme.name)
                .css("margin", "15px 0 8px")
                .appendTo(card);

            $("<p>").text(
                applied ? "Currently Applied" : "Ready to Apply"
            ).css({
                color: applied ? "#16a34a" : "var(--text-muted)"
            }).appendTo(card);

            $("<button>")
                .addClass("btn btn-default btn-sm")
                .text("Preview")
                .appendTo(card)
                .on("click", () => {
                    const dialog = new frappe.ui.Dialog({
                        title: theme.name,
                        size: "large",
                        fields: [{
                            fieldtype: "HTML",
                            fieldname: "preview"
                        }]
                    });

                    preview(
                        theme,
                        dialog.fields_dict.preview.$wrapper
                    );

                    dialog.show();
                });

            $("<button>")
                .addClass("btn btn-primary btn-sm ml-2")
                .text(applied ? "Applied" : "Apply Theme")
                .prop("disabled", applied)
                .appendTo(card)
                .on("click", async function () {
                    await call("save_preference", {
                        theme: theme.value
                    }, "POST");

                    frappe.show_alert({
                        message: "Login theme applied",
                        indicator: "green"
                    });

                    await render();
                });
        });

        await renderCustomLogin(selected);

        } finally {
            rendering = false;
        }
    }

    async function adjustLoginImage(source) {

        await frappe.require([
            "/assets/custom_theme/vendor/cropper/cropper.min.css",
            "/assets/custom_theme/vendor/cropper/cropper.min.js"
        ]);

        if (typeof window.Cropper !== "function") {
            throw new Error("CropperJS could not be loaded");
        }

        return new Promise((resolve, reject) => {

            let cropper = null;
            let completed = false;
            let ready = false;

            const dialog = new frappe.ui.Dialog({
                title: __("Crop Login Image"),
                size: "extra-large",
                fields: [
                    {
                        fieldname: "editor",
                        fieldtype: "HTML"
                    }
                ],

                primary_action_label: __("Save & Upload"),

                primary_action() {

                    if (!cropper || !ready) return;

                    try {
                        const canvas = cropper.getCroppedCanvas({
                            maxWidth: 3840,
                            maxHeight: 2160,
                            imageSmoothingEnabled: true,
                            imageSmoothingQuality: "high",
                            fillColor: "#ffffff"
                        });

                        if (!canvas || !canvas.width || !canvas.height) {
                            return;
                        }

                        let quality = 0.95;
                        let result = canvas.toDataURL(
                            "image/jpeg", quality
                        );

                        while (
                            result.length > 6.9 * 1024 * 1024 &&
                            quality > 0.4
                        ) {
                            quality -= 0.1;
                            result = canvas.toDataURL(
                                "image/jpeg", quality
                            );
                        }

                        if (result.length > 6.9 * 1024 * 1024) {
                            frappe.msgprint(
                                __("Please select a smaller crop area.")
                            );
                            return;
                        }

                        completed = true;
                        resolve(result);
                        dialog.hide();

                    } catch (error) {
                        completed = true;
                        reject(error);
                        dialog.hide();
                    }
                }
            });

            const body = $(
                dialog.fields_dict.editor.wrapper
            );

            $("<p>")
                .addClass("text-muted")
                .text(__("Drag the crop box corners to select the image area."))
                .appendTo(body);

            const image = $("<img>").css({
                display: "block",
                maxWidth: "100%",
                maxHeight: "550px",
                margin: "auto"
            }).appendTo(body)[0];

            dialog.set_secondary_action_label(__("Cancel"));

            dialog.set_secondary_action(() => dialog.hide());

            dialog.$wrapper.one("hidden.bs.modal", function () {

                if (cropper) {
                    cropper.destroy();
                    cropper = null;
                }

                if (!completed) resolve(null);
            });

            dialog.$wrapper.one("shown.bs.modal", function () {

                image.onload = function () {

                    try {
                        cropper = new window.Cropper(image, {
                            aspectRatio: NaN,
                            viewMode: 1,
                            dragMode: "crop",
                            autoCropArea: 0.85,
                            responsive: true,
                            cropBoxMovable: true,
                            cropBoxResizable: true,
                            zoomable: false,
                            scalable: false,
                            rotatable: false,
                            toggleDragModeOnDblclick: false,
                            guides: true,
                            background: false,

                            ready() {
                                ready = true;
                            }
                        });

                    } catch (error) {
                        completed = true;
                        reject(error);
                        dialog.hide();
                    }
                };

                image.onerror = function () {
                    completed = true;
                    reject(new Error("Unable to load image"));
                    dialog.hide();
                };

                image.src = source;
            });

            dialog.show();
        });
    }


    async function renderCustomLogin(selected) {
        const service = {
            getCustomWallpaper: () => call("get_custom_login"),
            uploadCustomWallpaper: image =>
                call("upload_custom_login", {image}, "POST"),
            save: () =>
                call("save_preference", {theme: "custom"}, "POST"),
            removeCustomWallpaper: () =>
                call("remove_custom_login", {}, "POST")
        };
        const uploaded = await service.getCustomWallpaper();

        const card = $("<div>").css({
            border: "1px solid var(--border-color)",
            background: "var(--card-bg)",
            borderRadius: "12px",
            padding: "16px"
        }).prependTo(grid);

        const preview = $("<div>").css({
            height: "180px",
            borderRadius: "8px",
            marginBottom: "16px",
            overflow: "hidden",
            background: "var(--control-bg)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center"
        }).appendTo(card);

        if (uploaded) {
            $("<img>").attr({
                src: uploaded,
                alt: __("Custom Login Image")
            }).css({
                width: "100%",
                height: "100%",
                objectFit: "cover"
            }).appendTo(preview);
        } else {
            $("<span>").text("+").css({
                fontSize: "48px",
                color: "var(--text-muted)"
            }).appendTo(preview);
        }

        $("<h4>")
            .text(__("Upload Custom Login Image"))
            .appendTo(card);

        $("<p>").addClass("text-muted")
            .text(uploaded && selected === "custom"
                ? __("Currently Applied")
                : __("JPG, PNG, WebP"))
            .appendTo(card);

        const actions = $("<div>").css({
            display: "flex",
            gap: "8px",
            flexWrap: "wrap"
        }).appendTo(card);

        const input = $("<input>").attr({
            type: "file",
            accept: "image/png,image/jpeg,image/webp"
        }).hide().appendTo(card);

        const uploadButton = $("<button>")
            .addClass("btn btn-primary")
            .text(uploaded ? __("Replace") : __("Upload Image"))
            .appendTo(actions)
            .on("click", () => input.trigger("click"));

        if (!uploaded) {
            uploadButton.hide();

            preview.css("cursor", "pointer")
                .attr({
                    role: "button",
                    tabindex: "0",
                    title: __("Upload Custom Login Image")
                })
                .on("click", () => input.trigger("click"))
                .on("keydown", function (event) {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        input.trigger("click");
                    }
                });
        }

        input.on("change", async function () {
            const file = this.files[0];

            if (!file) return;

            if (file.size > 5 * 1024 * 1024) {
                frappe.msgprint(__("Maximum image size is 5 MB."));
                this.value = "";
                return;
            }

            uploadButton.prop("disabled", true);

            try {
                const image = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                });

                const adjustedImage = await adjustLoginImage(image);

                if (!adjustedImage) return;

                await service.uploadCustomWallpaper(adjustedImage);

                frappe.show_alert({
                    message: __("Login image uploaded"),
                    indicator: "green"
                });

                await render();

            } catch (error) {
                console.error(error);
                frappe.msgprint(__("Unable to upload login image."));
            } finally {
                uploadButton.prop("disabled", false);
                this.value = "";
            }
        });

        if (uploaded) {
            $("<button>")
                .addClass("btn btn-default")
                .text(selected === "custom"
                    ? __("Applied")
                    : __("Apply Theme"))
                .prop("disabled", selected === "custom")
                .appendTo(actions)
                .on("click", async function () {
                    $(this).prop("disabled", true);

                    try {
                        await service.save(uploaded);
                        await render();
                    } catch (error) {
                        $(this).prop("disabled", false);
                        frappe.msgprint(__("Unable to apply login image."));
                    }
                });

            $("<button>")
                .addClass("btn btn-default")
                .text(__("Remove"))
                .appendTo(actions)
                .on("click", function () {
                    frappe.confirm(
                        __("Remove custom login image?"),
                        async () => {
                            try {
                                await service.removeCustomWallpaper();
                                await render();
                            } catch (error) {
                                frappe.msgprint(__("Unable to remove login image."));
                            }
                        }
                    );
                });
        }
    }


    page.set_primary_action("Refresh Themes", render);

    page.set_secondary_action("Reset to Default", async () => {
        await call("save_preference", {
            theme: "default"
        }, "POST");

        frappe.show_alert({
            message: "Default login theme restored",
            indicator: "green"
        });

        await render();
    });

    wrapper.refresh_login_themes = render;
    render();
};

frappe.pages["login-page-themes"].on_page_show = function (wrapper) {
    if (wrapper.refresh_login_themes) {
        wrapper.refresh_login_themes();
    }
};
