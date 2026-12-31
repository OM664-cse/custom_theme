(function () {
    "use strict";

    const root = document.documentElement;

    window.custom_wallpaper = {

        resolveImage(value) {
            if (typeof value !== "string") return null;

            if (/^[a-z0-9-]+\.svg$/i.test(value)) {
                return "/assets/custom_theme/wallpapers/" + value;
            }

            if (/^\/files\/[^\/?#]+\.(webp|png|jpe?g)$/i.test(value)) {
                return value;
            }

            return null;
        },

        async getCustomWallpaper() {
            const response = await frappe.call({
                method: "custom_theme.wallpaper.get_custom_wallpaper",
                type: "GET"
            });

            return response.message || "";
        },

        async uploadCustomWallpaper(image) {
            const response = await frappe.call({
                method: "custom_theme.wallpaper.upload_custom_wallpaper",
                type: "POST",
                args: { image }
            });

            await this.load();

            return response.message;
        },

        async removeCustomWallpaper() {
            const response = await frappe.call({
                method: "custom_theme.wallpaper.remove_custom_wallpaper",
                type: "POST"
            });

            this.apply(response.message);
        },

        async getWallpapers() {
            const response = await frappe.call({
                method: "custom_theme.wallpaper.get_wallpapers",
                type: "GET"
            });

            return response.message || [];
        },

        async getPreference() {
            const response = await frappe.call({
                method: "custom_theme.wallpaper.get_preference",
                type: "GET"
            });

            return response.message || "default";
        },

        apply(wallpaper) {
            root.removeAttribute("data-ct-wallpaper");
            root.style.removeProperty("--ct-desktop-wallpaper");

            if (wallpaper === "default") return;

            const image = this.resolveImage(wallpaper);

            if (!image) return;

            root.style.setProperty(
                "--ct-desktop-wallpaper",
                "url(" + JSON.stringify(image) + ")"
            );

            root.setAttribute("data-ct-wallpaper", "1");
        },

        async save(wallpaper) {
            const response = await frappe.call({
                method: "custom_theme.wallpaper.save_preference",
                type: "POST",
                args: { wallpaper }
            });

            this.apply(response.message);
        },

        async load() {
            this.apply(await this.getPreference());
        },

        async reset() {
            await this.save("default");
        }
    };

    $(document).on("app_ready", function () {
        window.custom_wallpaper.load().catch(console.error);
    });
})();

/* BEGIN: Wallpaper Colour Settings */

(function () {
    const root = document.documentElement;
    const wallpaper = window.custom_wallpaper;

    let requestId = 0;

    wallpaper.getTextColour = async function () {
        const response = await frappe.call({
            method: "custom_theme.wallpaper.get_text_colour",
            type: "GET"
        });

        return response.message || "default";
    };

    wallpaper.saveTextColour = async function (colour) {
        const response = await frappe.call({
            method: "custom_theme.wallpaper.save_text_colour",
            type: "POST",
            args: { colour }
        });

        if (response.message === "default") {
            root.style.removeProperty("--ct-wallpaper-text");
        } else {
            root.style.setProperty(
                "--ct-wallpaper-text", response.message
            );
        }
    };

    function extractColour(url) {
        const id = ++requestId;

        root.style.removeProperty("--ct-wallpaper-card");

        const image = new Image();

        image.onload = function () {
            if (id !== requestId) return;

            try {
                const canvas = document.createElement("canvas");
                canvas.width = 64;
                canvas.height = 64;

                const ctx = canvas.getContext("2d");

                ctx.drawImage(image, 0, 0, 64, 64);

                const pixels = ctx.getImageData(
                    0, 0, 64, 64
                ).data;

                const groups = new Map();

                for (let i = 0; i < pixels.length; i += 4) {
                    if (pixels[i + 3] < 128) continue;

                    const r = pixels[i];
                    const g = pixels[i + 1];
                    const b = pixels[i + 2];

                    const key = [
                        r >> 5,
                        g >> 5,
                        b >> 5
                    ].join(",");

                    const group = groups.get(key) ||
                        { r: 0, g: 0, b: 0, count: 0 };

                    group.r += r;
                    group.g += g;
                    group.b += b;
                    group.count++;

                    groups.set(key, group);
                }

                const dominant = [...groups.values()]
                    .sort((a, b) => b.count - a.count)[0];

                if (!dominant) return;

                const rgb = ["r", "g", "b"].map(
                    key => Math.round(
                        (dominant[key] / dominant.count) * .75
                        + 255 * .25
                    )
                );

                root.style.setProperty(
                    "--ct-wallpaper-card",
                    `rgba(${rgb.join(",")}, 0.85)`
                );

            } catch (error) {
                console.warn("Wallpaper colour:", error);
            }
        };

        image.src = url;
    }

    const originalApply = wallpaper.apply;

    wallpaper.apply = function (value) {
        ++requestId;

        root.style.removeProperty("--ct-wallpaper-card");

        originalApply.call(this, value);

        if (root.hasAttribute("data-ct-wallpaper")) {
            extractColour(this.resolveImage(value));
        }
    };

    $(document).on("app_ready", async function () {
        try {
            const colour = await wallpaper.getTextColour();

            if (colour === "default") {
                root.style.removeProperty("--ct-wallpaper-text");
            } else {
                root.style.setProperty(
                    "--ct-wallpaper-text", colour
                );
            }
        } catch (error) {
            console.error(error);
        }
    });
})();

/* END: Wallpaper Colour Settings */
