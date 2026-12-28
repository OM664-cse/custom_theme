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

                    return library;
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

    function makeIcon(name) {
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

            if (!name || !library.has(name)) {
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

    async function openPicker(target) {
        await loadLibrary();

        const theme = activeTheme;
        let selected = mapping[target.key] || "";
        let limit = 80;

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

        wrapper.append(search, results, grid, more, preview);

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
                .filter(name => name.includes(query))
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
                label.textContent = name;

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

        contextMenu.append(change, reset);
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
