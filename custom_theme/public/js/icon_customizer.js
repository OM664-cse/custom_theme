(() => {
    "use strict";

    const root = document.documentElement;

    const selector = [
        ".sidebar-item-icon",
        ".dock-item-icon",
        ".sidebar-header .header-logo",
        ".dock-logo .header-logo"
    ].join(", ");

    let activeTheme = null;
    let mapping = {};
    let library = new Map();
    let libraryPromise = null;
    let fluentLibrary = new Map();
    let observer = null;
    let scheduled = false;
    let contextMenu = null;

    function loadLibrary() {
        if (!libraryPromise) {
            libraryPromise = fetch(
                "/assets/custom_theme/fonts/material_symbols/" +
                "material_symbols_outlined.codepoints"
            )
                .then(response => {
                    if (!response.ok) {
                        throw new Error("Icon library unavailable");
                    }
                    return response.text();
                })
                .then(text => {
                    text.split(/\r?\n/).forEach(line => {
                        const [name, hex] = line.trim().split(/\s+/);

                        if (name && /^[0-9a-f]+$/i.test(hex || "")) {
                            const point = parseInt(hex, 16);

                            if (point <= 0x10ffff) {
                                library.set(
                                    name,
                                    String.fromCodePoint(point)
                                );
                            }
                        }
                    });

                    return fetch("/assets/custom_theme/icons/fluent_color/icons.json")
                        .then(response => {
                            if (!response.ok) {
                                throw new Error("Fluent library unavailable");
                            }
                            return response.json();
                        })
                        .then(data => {
                            Object.entries(data.icons).forEach(([name, icon]) => {
                                const key = "fluent:" + name;

                                fluentLibrary.set(key, {
                                    body: icon.body,
                                    width: icon.width || data.width || 24,
                                    height: icon.height || data.height || 24
                                });

                                library.set(key, name);
                            });

                            return library;
                        })
                        .catch(error => {
                            console.error(error);
                            return library;
                        });
                })
                .catch(error => {
                    libraryPromise = null;
                    throw error;
                });
        }

        return libraryPromise;
    }

    function getTarget(element) {
        const sidebar = element.closest(
            ".sidebar-item-container"
        );

        if (sidebar) {
            const label = sidebar.getAttribute("item-name");
            const anchor = element.closest("a.item-anchor");
            const route = anchor?.getAttribute("href") || "";

            if (label) {
                return {
                    label,
                    key: "sidebar:" + label + ":" + route
                };
            }
        }

        const dock = element.closest(".dock-item");

        if (dock) {
            const label = dock.getAttribute("aria-label");

            if (label) {
                return {
                    label,
                    key: "dock:" + label
                };
            }
        }

        const header = element.closest(
            ".sidebar-header, .dock-logo"
        );

        if (header) {
            const label = header.querySelector(
                ".header-title"
            )?.textContent.trim();

            if (label) {
                return {
                    label,
                    key: "header:" + label
                };
            }
        }

        return null;
    }

    function isCustomLogo(name) {
        return typeof name === "string" &&
            /^upload:\/files\/[a-zA-Z0-9_-]+\.png$/.test(name);
    }

    function makeIcon(name) {
        if (isCustomLogo(name)) {
            const icon = document.createElement("img");

            icon.className = "ct-custom-logo";
            icon.src = name.slice("upload:".length);
            icon.alt = "";
            icon.setAttribute("aria-hidden", "true");

            return icon;
        }

        if (fluentLibrary.has(name)) {
            const data = fluentLibrary.get(name);

            const svg = `<svg xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 ${data.width} ${data.height}">
                ${data.body}
            </svg>`;

            const icon = document.createElement("img");

            icon.className = "ct-fluent-icon";
            icon.src = "data:image/svg+xml;charset=utf-8," +
                encodeURIComponent(svg);

            icon.alt = "";
            icon.setAttribute("aria-hidden", "true");

            return icon;
        }

        const icon = document.createElement("span");

        icon.className = "ct-material-icon";
        icon.textContent = library.get(name) || "";
        icon.setAttribute("aria-hidden", "true");

        return icon;
    }

    function restoreIcon(element) {
        element.querySelectorAll(
            ":scope > .ct-menu-symbol"
        ).forEach(node => node.remove());

        element.classList.remove("ct-icon-replaced");
    }

    function renderIcons() {
        if (!activeTheme) return;

        document.querySelectorAll(selector).forEach(element => {
            const target = getTarget(element);
            const name = target && mapping[target.key];

            if (!name || (!library.has(name) && !isCustomLogo(name))) {
                restoreIcon(element);
                return;
            }

            const existing = element.querySelector(
                ":scope > .ct-menu-symbol"
            );

            if (existing?.dataset.iconName === name) {
                return;
            }

            restoreIcon(element);

            const icon = makeIcon(name);

            icon.classList.add("ct-menu-symbol");
            icon.dataset.iconName = name;

            element.appendChild(icon);
            element.classList.add("ct-icon-replaced");
        });
    }

    function scheduleRender() {
        if (scheduled) return;

        scheduled = true;

        requestAnimationFrame(() => {
            scheduled = false;
            renderIcons();
        });
    }

    function closeContextMenu() {
        contextMenu?.remove();
        contextMenu = null;
    }

    async function saveIcon(target, name) {
        const theme = activeTheme;

        if (!theme) return;

        const response = await frappe.call({
            method: "custom_theme.api.save_menu_icon",
            type: "POST",
            args: {
                theme,
                menu_key: target.key,
                icon_name: name || ""
            }
        });

        if (theme !== activeTheme) return;

        mapping = response.message || {};
        renderIcons();

        frappe.show_alert({
            message: name ? __("Icon updated") : __("Icon reset"),
            indicator: "green"
        });
    }


    function uploadCustomLogo(target) {
        const theme = activeTheme;

        const dialog = new frappe.ui.Dialog({
            title: __("Upload Custom Logo") + " — " + target.label,
            fields: [
                {
                    fieldname: "logo_picker",
                    fieldtype: "HTML"
                }
            ],
            primary_action_label: __("Apply Logo"),

            async primary_action() {
                const file = input.files[0];

                if (!file) {
                    frappe.msgprint(__("Please select a logo."));
                    return;
                }

                if (theme !== activeTheme) {
                    dialog.hide();
                    return;
                }

                if (file.size > 2 * 1024 * 1024) {
                    frappe.msgprint(__("Logo must be below 2 MB."));
                    return;
                }

                dialog.get_primary_btn().prop("disabled", true);

                try {
                    const content = await new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = () => resolve(reader.result);
                        reader.onerror = reject;
                        reader.readAsDataURL(file);
                    });

                    const response = await frappe.call({
                        method: "custom_theme.api.upload_menu_logo",
                        type: "POST",
                        args: {
                            theme,
                            menu_key: target.key,
                            content
                        }
                    });

                    if (theme === activeTheme) {
                        mapping = response.message || {};
                        renderIcons();
                    }

                    dialog.hide();

                    frappe.show_alert({
                        message: __("Custom logo updated"),
                        indicator: "green"
                    });
                } finally {
                    dialog.get_primary_btn().prop("disabled", false);
                }
            }
        });

        const wrapper =
            dialog.fields_dict.logo_picker.$wrapper[0];

        const input = document.createElement("input");

        input.type = "file";
        input.accept = "image/png,image/jpeg,image/webp";
        input.className = "form-control";

        const preview = document.createElement("div");
        preview.className = "ct-upload-preview";

        const image = document.createElement("img");
        image.alt = "Logo preview";
        image.hidden = true;

        const help = document.createElement("small");
        help.textContent = "PNG, JPG, JPEG, WebP — Max 2 MB";

        preview.appendChild(image);
        wrapper.append(input, preview, help);

        input.addEventListener("change", () => {
            const file = input.files[0];

            image.hidden = true;
            image.removeAttribute("src");

            if (!file || file.size > 2 * 1024 * 1024) return;

            const reader = new FileReader();

            reader.onload = () => {
                image.src = reader.result;
                image.hidden = false;
            };

            reader.readAsDataURL(file);
        });

        dialog.show();
    }

    async function openPicker(target) {
        await loadLibrary();

        const theme = activeTheme;
        let selected = mapping[target.key] || "";
        let limit = 80;

        let selectedPackage = selected.startsWith("fluent:")
            ? "fluent"
            : "material";

        const dialog = new frappe.ui.Dialog({
            title: __("Change Icon") + " — " + target.label,
            size: "large",
            fields: [
                {
                    fieldname: "icon_picker",
                    fieldtype: "HTML"
                }
            ],
            primary_action_label: __("Apply Icon"),

            async primary_action() {
                if (!selected) {
                    frappe.msgprint(__("Please select an icon."));
                    return;
                }

                if (theme !== activeTheme) {
                    dialog.hide();
                    return;
                }

                dialog.get_primary_btn().prop("disabled", true);

                try {
                    await saveIcon(target, selected);
                    dialog.hide();
                } finally {
                    dialog.get_primary_btn().prop("disabled", false);
                }
            }
        });

        const wrapper =
            dialog.fields_dict.icon_picker.$wrapper[0];

        const search = document.createElement("input");
        search.type = "search";
        search.className = "form-control ct-icon-search";
        search.placeholder = "Search icons (e.g. settings, home)";
        search.setAttribute("aria-label", "Search icons");

        const results = document.createElement("div");
        results.className = "ct-icon-results";

        const grid = document.createElement("div");
        grid.className = "ct-icon-grid";

        const more = document.createElement("button");
        more.type = "button";
        more.className = "btn btn-default btn-sm";
        more.textContent = __("Load More");

        const preview = document.createElement("div");
        preview.className = "ct-icon-preview";

        const packageSelector = document.createElement("select");

        packageSelector.className = "form-control ct-icon-package";

        [
            ["material", "Google Material Symbols"],
            ["fluent", "Fluent UI System Color Icons"]
        ].forEach(([value, label]) => {
            const option = document.createElement("option");

            option.value = value;
            option.textContent = label;

            packageSelector.appendChild(option);
        });

        packageSelector.value = selectedPackage;

        wrapper.append(
            packageSelector,
            search,
            results,
            grid,
            more,
            preview
        );

        packageSelector.addEventListener("change", () => {
            selectedPackage = packageSelector.value;
            limit = 80;
            renderGrid();
        });

        function updatePreview() {
            preview.replaceChildren();

            if (selected) {
                preview.appendChild(makeIcon(selected));
            }

            const label = document.createElement("div");
            label.textContent = target.label;

            const detail = document.createElement("small");
            detail.textContent = selected
                ? "Selected: " + selected
                : "Select an icon";

            preview.append(label, detail);
        }

        function renderGrid() {
            const query = search.value.trim()
                .toLowerCase()
                .replace(/\s+/g, "_");

            const matches = [...library.keys()]
                .filter(name => {
                    const isFluent = name.startsWith("fluent:");

                    if (selectedPackage === "fluent" && !isFluent) {
                        return false;
                    }

                    if (selectedPackage === "material" && isFluent) {
                        return false;
                    }

                    return name
                        .replace(/^fluent:/, "")
                        .replace(/-/g, "_")
                        .includes(query.replace(/-/g, "_"));
                })
                .sort((a, b) => {
                    return Number(b === query) -
                        Number(a === query) ||
                        Number(b.startsWith(query)) -
                        Number(a.startsWith(query)) ||
                        a.localeCompare(b);
                });

            grid.replaceChildren();

            results.textContent =
                matches.length + " icons found";

            matches.slice(0, limit).forEach(name => {
                const button = document.createElement("button");

                button.type = "button";
                button.className = "ct-icon-option";

                button.classList.toggle(
                    "selected", selected === name
                );

                const label = document.createElement("span");
                label.className = "ct-icon-name";
                label.textContent = name.replace(/^fluent:/, "");

                button.append(makeIcon(name), label);

                button.addEventListener("click", () => {
                    selected = name;

                    grid.querySelectorAll(".selected")
                        .forEach(item => {
                            item.classList.remove("selected");
                        });

                    button.classList.add("selected");
                    updatePreview();
                });

                grid.appendChild(button);
            });

            more.hidden = matches.length <= limit;
        }

        search.addEventListener("input", () => {
            limit = 80;
            renderGrid();
        });

        more.addEventListener("click", () => {
            limit += 80;
            renderGrid();
        });

        renderGrid();
        updatePreview();

        dialog.show();
        search.focus();
    }

    document.addEventListener("contextmenu", event => {
        if (!activeTheme) return;

        const element = event.target.closest(selector);

        if (!element) return;

        const target = getTarget(element);

        if (!target) return;

        event.preventDefault();
        event.stopPropagation();

        closeContextMenu();

        contextMenu = document.createElement("div");
        contextMenu.className = "ct-icon-context-menu";

        const change = document.createElement("button");
        change.textContent = __("Change Icon");

        change.onclick = () => {
            closeContextMenu();

            openPicker(target).catch(() => {
                frappe.msgprint(__("Unable to load icons."));
            });
        };

        const reset = document.createElement("button");
        reset.textContent = __("Reset Icon");

        reset.onclick = () => {
            closeContextMenu();

            saveIcon(target, null).catch(console.error);
        };

        const upload = document.createElement("button");
        upload.textContent = __("Upload Custom Logo");

        upload.onclick = () => {
            closeContextMenu();
            uploadCustomLogo(target);
        };

        contextMenu.append(change, upload, reset);
        document.body.appendChild(contextMenu);

        contextMenu.style.left = Math.max(
            0,
            Math.min(
                event.clientX,
                window.innerWidth - contextMenu.offsetWidth
            )
        ) + "px";

        contextMenu.style.top = Math.max(
            0,
            Math.min(
                event.clientY,
                window.innerHeight - contextMenu.offsetHeight
            )
        ) + "px";
    }, true);

    document.addEventListener("click", event => {
        if (!contextMenu?.contains(event.target)) {
            closeContextMenu();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeContextMenu();
        }
    });

    window.custom_theme_icons = {
        async apply(theme) {
            this.clear();

            activeTheme = theme.theme_code;

            try {
                mapping = JSON.parse(
                    theme.menu_icon_configuration || "{}"
                );

                if (!mapping || typeof mapping !== "object" ||
                    Array.isArray(mapping)) {
                    mapping = {};
                }
            } catch {
                mapping = {};
            }

            if (/^\d+$/.test(String(theme.icon_size || ""))) {
                root.style.setProperty(
                    "--ct-icon-size",
                    theme.icon_size + "px"
                );
            }

            await loadLibrary();

            if (activeTheme !== theme.theme_code) return;

            renderIcons();

            observer?.disconnect();

            observer = new MutationObserver(scheduleRender);

            observer.observe(document.body, {
                childList: true,
                subtree: true
            });
        },

        clear() {
            activeTheme = null;
            mapping = {};

            observer?.disconnect();
            observer = null;

            closeContextMenu();

            root.style.removeProperty("--ct-icon-size");

            document.querySelectorAll(".ct-icon-replaced")
                .forEach(restoreIcon);
        }
    };
})();
