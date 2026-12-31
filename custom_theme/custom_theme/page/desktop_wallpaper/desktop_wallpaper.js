frappe.pages["desktop-wallpaper"].on_page_load = function (wrapper) {

    const page = frappe.ui.make_app_page({
        parent: wrapper,
        title: __("Desktop Wallpaper"),
        single_column: true
    });


    /* BEGIN: Wallpaper Text Picker */

    const settings = $("<div>")
        .css({
            padding: "16px",
            marginTop: "16px",
            border: "1px solid var(--border-color)",
            borderRadius: "12px",
            background: "var(--card-bg)"
        })
        .appendTo(page.main);

    $("<h4>")
        .text(__("Text Colour"))
        .appendTo(settings);

    const colourRow = $("<div>")
        .css({
            display: "flex",
            alignItems: "center",
            gap: "12px"
        })
        .appendTo(settings);

    const colourInput = $("<input>")
        .attr("type", "color")
        .css({
            width: "48px",
            height: "36px",
            cursor: "pointer"
        })
        .appendTo(colourRow);

    const colourValue = $("<span>")
        .appendTo(colourRow);

    window.custom_wallpaper.getTextColour()
        .then(colour => {
            colourInput.val(
                colour === "default" ? "#242424" : colour
            );
            colourValue.text(
                colour === "default" ? __("Default") : colour
            );
        })
        .catch(console.error);

    colourInput.on("input", function () {
        colourValue.text(this.value);
    });

    $("<button>")
        .addClass("btn btn-primary")
        .text(__("Save Text Colour"))
        .appendTo(colourRow)
        .on("click", async function () {
            const button = $(this);
            button.prop("disabled", true);

            try {
                await window.custom_wallpaper.saveTextColour(
                    colourInput.val()
                );

                frappe.show_alert({
                    message: __("Text colour saved"),
                    indicator: "green"
                });
            } catch (error) {
                frappe.msgprint(
                    __("Unable to save text colour.")
                );
            } finally {
                button.prop("disabled", false);
            }
        });


    $("<button>")
        .addClass("btn btn-default")
        .text(__("Clear"))
        .appendTo(colourRow)
        .on("click", async function () {
            const button = $(this);
            button.prop("disabled", true);

            try {
                await window.custom_wallpaper.saveTextColour(
                    "default"
                );

                colourInput.val("#242424");
                colourValue.text(__("Default"));

                frappe.show_alert({
                    message: __("Default text colour restored"),
                    indicator: "green"
                });
            } catch (error) {
                frappe.msgprint(
                    __("Unable to restore default colour.")
                );
            } finally {
                button.prop("disabled", false);
            }
        });

    /* END: Wallpaper Text Picker */

    const container = $("<div>")
        .css({
            display: "grid",
            gridTemplateColumns:
                "repeat(auto-fit, minmax(260px, 1fr))",
            gap: "20px",
            padding: "20px 0"
        })
        .appendTo(page.main);



    /* BEGIN: Wallpaper Crop Editor */

    async function adjustWallpaper(source) {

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
                title: __("Crop Wallpaper"),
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

    /* END: Wallpaper Crop Editor */

    async function renderCustomWallpaper(selected) {
        const service = window.custom_wallpaper;
        const uploaded = await service.getCustomWallpaper();

        const card = $("<div>").css({
            border: "1px solid var(--border-color)",
            background: "var(--card-bg)",
            borderRadius: "12px",
            padding: "16px"
        }).appendTo(container);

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
                alt: __("Custom Wallpaper")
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
            .text(__("Upload Custom Wallpaper"))
            .appendTo(card);

        $("<p>").addClass("text-muted")
            .text(uploaded && selected === uploaded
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
                    title: __("Upload Custom Wallpaper")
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

                const adjustedImage = await adjustWallpaper(image);

                if (!adjustedImage) return;

                await service.uploadCustomWallpaper(adjustedImage);

                frappe.show_alert({
                    message: __("Wallpaper uploaded"),
                    indicator: "green"
                });

                await renderWallpapers();

            } catch (error) {
                console.error(error);
                frappe.msgprint(__("Unable to upload wallpaper."));
            } finally {
                uploadButton.prop("disabled", false);
                this.value = "";
            }
        });

        if (uploaded) {
            $("<button>")
                .addClass("btn btn-default")
                .text(selected === uploaded
                    ? __("Applied")
                    : __("Apply Wallpaper"))
                .prop("disabled", selected === uploaded)
                .appendTo(actions)
                .on("click", async function () {
                    $(this).prop("disabled", true);

                    try {
                        await service.save(uploaded);
                        await renderWallpapers();
                    } catch (error) {
                        $(this).prop("disabled", false);
                        frappe.msgprint(__("Unable to apply wallpaper."));
                    }
                });

            $("<button>")
                .addClass("btn btn-default")
                .text(__("Remove"))
                .appendTo(actions)
                .on("click", function () {
                    frappe.confirm(
                        __("Remove custom wallpaper?"),
                        async () => {
                            try {
                                await service.removeCustomWallpaper();
                                await renderWallpapers();
                            } catch (error) {
                                frappe.msgprint(__("Unable to remove wallpaper."));
                            }
                        }
                    );
                });
        }
    }

    async function renderWallpapers() {
        const wallpapers =
            await window.custom_wallpaper.getWallpapers();

        const selected =
            await window.custom_wallpaper.getPreference();

        container.empty();

        await renderCustomWallpaper(selected);

        for (const wallpaper of wallpapers) {

            const active = selected === wallpaper.value;

            const card = $("<div>")
                .css({
                    border: "1px solid var(--border-color)",
                    background: "var(--card-bg)",
                    borderRadius: "12px",
                    padding: "16px"
                })
                .appendTo(container);

            $("<img>")
                .attr({
                    src: wallpaper.image,
                    alt: wallpaper.name
                })
                .css({
                    width: "100%",
                    height: "180px",
                    objectFit: "cover",
                    borderRadius: "8px",
                    marginBottom: "16px"
                })
                .appendTo(card);

            $("<h4>")
                .text(wallpaper.name)
                .appendTo(card);

            $("<p>")
                .addClass("text-muted")
                .text(active ? __("Currently Applied") : "")
                .appendTo(card);

            $("<button>")
                .addClass("btn btn-primary")
                .text(
                    active
                        ? __("Applied")
                        : __("Apply Wallpaper")
                )
                .prop("disabled", active)
                .appendTo(card)
                .on("click", async function () {

                    const button = $(this);
                    button.prop("disabled", true);

                    try {
                        await window.custom_wallpaper.save(
                            wallpaper.value
                        );

                        frappe.show_alert({
                            message: __("Wallpaper applied"),
                            indicator: "green"
                        });

                        await renderWallpapers();

                    } catch (error) {
                        console.error(error);

                        frappe.msgprint(
                            __("Unable to apply wallpaper.")
                        );

                        button.prop("disabled", false);
                    }
                });
        }
    }

    page.set_primary_action(
        __("Refresh Wallpapers"),
        () => renderWallpapers().catch(console.error)
    );

    page.set_secondary_action(
        __("Reset to Default"),
        async function () {
            await window.custom_wallpaper.reset();

            frappe.show_alert({
                message: __("Default wallpaper restored"),
                indicator: "green"
            });

            await renderWallpapers();
        }
    );

    wrapper.refresh_wallpapers = renderWallpapers;
};

frappe.pages["desktop-wallpaper"].on_page_show = function (wrapper) {
    wrapper.refresh_wallpapers?.().catch(console.error);
};