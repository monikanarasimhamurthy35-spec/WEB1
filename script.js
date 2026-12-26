// Shared interactions for every page.
$(function () {
  const $menuToggle = $(".menu-toggle");
  const $navLinks = $("#primary-menu");
  const maxPhotoBytes = 1024 * 1024;
  const repeatDefinitions = {
    education: {
      label: "Education",
      fields: [
        { key: "qualification", label: "Qualification", type: "text", placeholder: "e.g. B.E. Computer Science" },
        { key: "institution", label: "Institution", type: "text", placeholder: "College or school name" },
        { key: "period", label: "Year / period", type: "text", placeholder: "e.g. 2023–Present" },
        { key: "result", label: "Result / details", type: "text", placeholder: "Grade, result, or relevant details" }
      ]
    },
    skills: {
      label: "Skill",
      fields: [
        { key: "name", label: "Skill", type: "text", placeholder: "e.g. JavaScript" },
        { key: "level", label: "Proficiency", type: "select", options: ["Beginner", "Intermediate", "Advanced"] }
      ]
    },
    experience: {
      label: "Experience",
      fields: [
        { key: "role", label: "Role", type: "text", placeholder: "e.g. Web development intern" },
        { key: "organization", label: "Organization", type: "text", placeholder: "Company or organization" },
        { key: "period", label: "Dates", type: "text", placeholder: "e.g. Jun–Aug 2025" },
        { key: "description", label: "Responsibilities", type: "textarea", placeholder: "What you worked on" }
      ]
    },
    projects: {
      label: "Project",
      fields: [
        { key: "title", label: "Project name", type: "text", placeholder: "Project title" },
        { key: "technologies", label: "Technologies", type: "text", placeholder: "Tools and technologies used" },
        { key: "description", label: "Description", type: "textarea", placeholder: "What the project does and your contribution" }
      ]
    }
  };

  function closeMenu() {
    $menuToggle.attr("aria-expanded", "false");
    $navLinks.removeClass("is-open");
  }

  $menuToggle.on("click", function () {
    const isExpanded = $(this).attr("aria-expanded") === "true";
    $(this).attr("aria-expanded", String(!isExpanded));
    $navLinks.toggleClass("is-open", !isExpanded);
  });

  $navLinks.find("a").on("click", closeMenu);

  $(document).on("keydown", function (event) {
    if (event.key === "Escape" && $menuToggle.length) {
      closeMenu();
    }
  });

  $(".current-year").text(new Date().getFullYear());
  $(".print-action, .pdf-action").on("click", function () {
    window.print();
  });

  $("[data-builder]").each(function () {
    initializeBuilder($(this));
  });

  function initializeBuilder($builder) {
    const type = $builder.data("builder");
    const storageKey = "bcsl504-" + type + "-builder-v1";
    const $form = $builder.find(".builder-form");
    const $panels = $form.find("[data-step-panel]");
    const $steps = $builder.find("[data-step-link]");
    const $progress = $builder.find("[data-step-progress]");
    const $error = $builder.find("[data-wizard-error]");
    const $status = $builder.find("[data-save-status]");
    const $document = $builder.find("[data-document]");
    const $template = $builder.find("[data-template-select]");
    let activeStep = 0;
    let photoData = "";
    let saveTimer;
    let savedLoadFailed = false;
    let nextItemId = 0;

    function setStatus(message, isError) {
      $status.text(message).toggleClass("status-error", Boolean(isError));
    }

    function loadSavedData() {
      try {
        const saved = window.localStorage.getItem(storageKey);
        const data = saved ? JSON.parse(saved) : {};
        if (!data || typeof data !== "object" || Array.isArray(data)) {
          savedLoadFailed = true;
          setStatus("The saved draft is invalid. You can continue with a new one.", true);
          return {};
        }
        return data;
      } catch (error) {
        savedLoadFailed = true;
        setStatus("The saved draft could not be read. You can continue with a new one.", true);
        return {};
      }
    }

    function collectFields() {
      const fields = { languages: [] };
      $form.find("[data-profile-field]").each(function () {
        const $field = $(this);
        const key = $field.data("profile-field");
        const element = this;

        if (element.type === "radio") {
          if (element.checked) {
            fields[key] = element.value;
          }
        } else if (element.type === "checkbox" && key === "languages") {
          if (element.checked) {
            fields.languages.push(element.value);
          }
        } else if (element.type === "checkbox") {
          fields[key] = element.checked;
        } else {
          fields[key] = $field.val();
        }
      });
      return fields;
    }

    function collectGroups() {
      const groups = {};
      $builder.find("[data-repeat-list]").each(function () {
        const groupName = $(this).data("repeat-list");
        groups[groupName] = $(this).children("[data-repeat-item]").map(function () {
          const entry = {};
          $(this).find("[data-item-field]").each(function () {
            entry[$(this).data("item-field")] = $(this).val();
          });
          return entry;
        }).get();
      });
      return groups;
    }

    function collectData() {
      return {
        fields: collectFields(),
        groups: collectGroups(),
        photo: photoData,
        template: $template.val() === "modern" ? "modern" : "classic"
      };
    }

    function saveData(data) {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(data));
        setStatus("Saved in this browser. Your information is not uploaded.", false);
      } catch (error) {
        setStatus("Could not save this draft in browser storage. Print or save a PDF before leaving.", true);
      }
    }

    function displayValue(value, fallback) {
      const text = String(value || "").trim();
      return text || fallback || "Not provided";
    }

    function formatDate(value) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) {
        return displayValue(value);
      }
      const parts = value.split("-");
      return parts[2] + "/" + parts[1] + "/" + parts[0];
    }

    function updatePhoto(data) {
      const isValidPhoto = /^data:image\/(?:jpeg|png|webp);base64,/.test(data || "");
      const $image = $builder.find("[data-photo-preview]");
      const $placeholder = $builder.find("[data-photo-placeholder]");
      if (isValidPhoto) {
        $image.attr("src", data).prop("hidden", false);
        $placeholder.prop("hidden", true);
      } else {
        $image.removeAttr("src").prop("hidden", true);
        $placeholder.prop("hidden", false);
      }
    }

    function renderEntries(groupName, entries) {
      const $target = $builder.find('[data-preview-list="' + groupName + '"]');
      const visibleEntries = (entries || []).filter(function (entry) {
        return Object.keys(entry).some(function (key) {
          return String(entry[key] || "").trim() !== "";
        });
      });
      $target.empty();

      if (!visibleEntries.length) {
        const hint = groupName === "skills" ? "Add skills to see them here." :
          groupName === "projects" ? "Add projects to see them here." :
            groupName === "experience" ? "Add experience to see it here." :
              "Add education details to see them here.";
        $("<p>").addClass("preview-empty").text(hint).appendTo($target);
        return;
      }

      visibleEntries.forEach(function (entry) {
        if (groupName === "skills") {
          const $skill = $("<span>").addClass("skill-chip").text(displayValue(entry.name));
          if (entry.level) {
            $("<small>").text(entry.level).appendTo($skill);
          }
          $("<div>").addClass("skill-chip-wrap").append($skill).appendTo($target);
          return;
        }

        const titleKey = groupName === "education" ? "qualification" :
          groupName === "experience" ? "role" : "title";
        const detailKey = groupName === "education" ? "result" : "description";
        const meta = groupName === "education" ?
          [entry.institution, entry.period].filter(Boolean).join(" · ") :
          groupName === "experience" ?
            [entry.organization, entry.period].filter(Boolean).join(" · ") :
            entry.technologies;
        const $item = $("<article>").addClass("document-entry");
        $("<h4>").text(displayValue(entry[titleKey], groupName === "education" ? "Education" :
          groupName === "experience" ? "Experience" : "Project")).appendTo($item);
        if (meta) {
          $("<p>").addClass("entry-meta").text(meta).appendTo($item);
        }
        if (entry[detailKey]) {
          $("<p>").addClass("pre-line").text(entry[detailKey]).appendTo($item);
        }
        $item.appendTo($target);
      });
    }

    function renderPreview(data) {
      const fields = data.fields || {};
      $builder.find("[data-preview-field]").each(function () {
        const key = $(this).data("preview-field");
        let value = fields[key];
        if (key === "dob" || key === "declarationDate") {
          value = formatDate(value);
        } else if (key === "gender" && value === "Other") {
          value = fields.genderOther || "Other";
        } else if (key === "languages" && Array.isArray(value)) {
          const otherLanguage = fields.otherLanguage || "";
          value = value.filter(function (language) {
            return language !== "Other";
          }).concat(otherLanguage ? [otherLanguage] : (value.includes("Other") ? ["Other"] : [])).join(", ");
        }
        $(this).text(displayValue(value, key === "fullName" ? "Your Name" :
          key === "headline" ? "Professional headline" :
            key === "objective" ? "Your career objective will appear here." :
              key === "address" ? "Address will appear here." : "Not provided"));
      });

      const name = String(fields.fullName || "").trim();
      const initials = name ? name.split(/\s+/).filter(Boolean).slice(0, 2).map(function (part) {
        return part.charAt(0).toUpperCase();
      }).join("") : (type === "resume" ? "YN" : "BD");
      $builder.find("[data-photo-placeholder]").text(initials);
      updatePhoto(data.photo);

      Object.keys(data.groups || {}).forEach(function (groupName) {
        renderEntries(groupName, data.groups[groupName]);
      });
      $document.removeClass("template-classic template-modern")
        .addClass("template-" + (data.template === "modern" ? "modern" : "classic"));
      $template.val(data.template === "modern" ? "modern" : "classic");
    }

    function refreshAndSaveLater() {
      const data = collectData();
      renderPreview(data);
      setStatus("Updating preview…", false);
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(function () {
        saveData(data);
      }, 250);
    }

    function addEntry(groupName, entryData) {
      const definition = repeatDefinitions[groupName];
      const $list = $builder.find('[data-repeat-list="' + groupName + '"]');
      if (!definition || !$list.length) {
        return;
      }
      const itemNumber = $list.children("[data-repeat-item]").length + 1;
      const itemId = ++nextItemId;
      const $item = $("<section>").addClass("repeat-item").attr("data-repeat-item", "");
      const $heading = $("<div>").addClass("repeat-item-heading");
      $("<h4>").addClass("repeat-item-title").text(definition.label + " " + itemNumber).appendTo($heading);
      $("<button>", { type: "button", class: "text-button remove-item", text: "Remove" })
        .attr("aria-label", "Remove " + definition.label.toLowerCase() + " " + itemNumber)
        .appendTo($heading);
      $item.append($heading);
      const $grid = $("<div>").addClass("repeat-item-grid");

      definition.fields.forEach(function (field) {
        const fieldId = type + "-" + groupName + "-" + itemId + "-" + field.key;
        const $wrapper = $("<div>").addClass("form-field");
        $("<label>").attr("for", fieldId).text(field.label).appendTo($wrapper);
        let $control;
        if (field.type === "textarea") {
          $control = $("<textarea>", { id: fieldId, rows: 2 });
          $control.attr("placeholder", field.placeholder);
        } else if (field.type === "select") {
          $control = $("<select>", { id: fieldId });
          $("<option>").val("").text("Choose a level").appendTo($control);
          field.options.forEach(function (option) {
            $("<option>").val(option).text(option).appendTo($control);
          });
        } else {
          $control = $("<input>", { id: fieldId, type: "text" }).attr("placeholder", field.placeholder);
        }
        $control.attr("data-item-field", field.key).val(entryData[field.key] || "");
        $wrapper.append($control).appendTo($grid);
      });
      $item.append($grid).appendTo($list);
      updateRepeatLabels($list, definition.label);
    }

    function updateRepeatLabels($list, label) {
      $list.children("[data-repeat-item]").each(function (index) {
        const number = index + 1;
        $(this).find(".repeat-item-title").text(label + " " + number);
        $(this).find(".remove-item").attr("aria-label", "Remove " + label.toLowerCase() + " " + number);
      });
    }

    function restoreData(saved) {
      const fields = saved.fields || {};
      $form.find("[data-profile-field]").each(function () {
        const $field = $(this);
        const key = $field.data("profile-field");
        const element = this;
        if (element.type === "radio") {
          element.checked = fields[key] === element.value;
        } else if (element.type === "checkbox" && key === "languages") {
          element.checked = Array.isArray(fields.languages) && fields.languages.includes(element.value);
        } else if (element.type === "checkbox") {
          element.checked = Boolean(fields[key]);
        } else if (Object.prototype.hasOwnProperty.call(fields, key)) {
          $field.val(fields[key]);
        }
      });

      Object.keys(repeatDefinitions).forEach(function (groupName) {
        const $list = $builder.find('[data-repeat-list="' + groupName + '"]');
        if (!$list.length) {
          return;
        }
        const entries = saved.groups && Array.isArray(saved.groups[groupName]) ? saved.groups[groupName] : [];
        (entries.length ? entries : [{}]).forEach(function (entry) {
          addEntry(groupName, entry);
        });
      });

      const possiblePhoto = typeof saved.photo === "string" &&
        /^data:image\/(?:jpeg|png|webp);base64,/.test(saved.photo) ? saved.photo : "";
      photoData = possiblePhoto;
      if (saved.template === "modern") {
        $template.val("modern");
      }
      renderPreview(collectData());
    }

    function setStep(index) {
      activeStep = Math.max(0, Math.min(index, $panels.length - 1));
      $panels.each(function (panelIndex) {
        this.hidden = panelIndex !== activeStep;
      });
      $steps.each(function (stepIndex) {
        const isCurrent = stepIndex === activeStep;
        $(this).toggleClass("is-current", isCurrent);
        $(this).prop("disabled", stepIndex > activeStep);
        if (isCurrent) {
          $(this).attr("aria-current", "step");
        } else {
          $(this).removeAttr("aria-current");
        }
      });
      const title = $panels.eq(activeStep).data("step-title");
      $builder.find("[data-step-heading]").text(title);
      $builder.find("[data-current-step]").text(activeStep + 1);
      $builder.find("[data-step-count]").text((activeStep + 1) + " / " + $panels.length);
      $progress.val(activeStep + 1);
      $builder.find("[data-previous]").prop("hidden", activeStep === 0);
      $builder.find("[data-next]").prop("hidden", activeStep === $panels.length - 1);
      $builder.find("[data-save]").prop("hidden", activeStep !== $panels.length - 1);
      $error.prop("hidden", true).text("");
    }

    function validateCurrentStep() {
      const $invalid = $panels.eq(activeStep).find(":input[required]").filter(function () {
        return !this.checkValidity();
      }).first();
      if (!$invalid.length) {
        return true;
      }
      const stepTitle = $panels.eq(activeStep).data("step-title");
      $error.text("Please complete the required fields in " + stepTitle + " before continuing.")
        .prop("hidden", false);
      $invalid[0].reportValidity();
      $invalid.trigger("focus");
      return false;
    }

    $steps.on("click", function () {
      const requestedStep = Number($(this).data("step-link"));
      if (requestedStep <= activeStep) {
        setStep(requestedStep);
      }
    });

    $builder.find("[data-next]").on("click", function () {
      if (validateCurrentStep()) {
        setStep(activeStep + 1);
      }
    });

    $builder.find("[data-previous]").on("click", function () {
      setStep(activeStep - 1);
    });

    $builder.find("[data-add-item]").on("click", function () {
      addEntry(String($(this).data("add-item")), {});
      refreshAndSaveLater();
    });

    $builder.on("click", ".remove-item", function () {
      const $list = $(this).closest("[data-repeat-list]");
      const groupName = $list.data("repeat-list");
      $(this).closest("[data-repeat-item]").remove();
      updateRepeatLabels($list, repeatDefinitions[groupName].label);
      refreshAndSaveLater();
    });

    $form.on("input change", "[data-profile-field], [data-item-field]", refreshAndSaveLater);
    $template.on("change", refreshAndSaveLater);

    $builder.find("[data-edit]").on("click", function () {
      setStep(0);
      $builder.find(".wizard-panel")[0].scrollIntoView({ behavior: "smooth", block: "start" });
      $builder.find("[data-profile-field]").filter(":visible").first().trigger("focus");
    });

    $builder.find("[data-save]").on("click", function () {
      if (!validateCurrentStep()) {
        return;
      }
      window.clearTimeout(saveTimer);
      saveData(collectData());
    });

    $builder.find("[data-reset]").on("click", function () {
      if (!window.confirm("Reset this builder and remove its saved draft from this browser?")) {
        return;
      }
      window.clearTimeout(saveTimer);
      let draftRemoved = true;
      try {
        window.localStorage.removeItem(storageKey);
      } catch (error) {
        draftRemoved = false;
      }
      $form[0].reset();
      $builder.find("[data-repeat-list]").empty();
      Object.keys(repeatDefinitions).forEach(function (groupName) {
        if ($builder.find('[data-repeat-list="' + groupName + '"]').length) {
          addEntry(groupName, {});
        }
      });
      $builder.find("[data-profile-photo]").val("");
      $template.val("classic");
      photoData = "";
      setStep(0);
      renderPreview(collectData());
      setStatus(draftRemoved ?
        "Builder reset. Enter details to create a new draft." :
        "Builder reset, but the saved draft could not be removed from browser storage.", !draftRemoved);
    });

    $builder.find("[data-remove-photo]").on("click", function () {
      $builder.find("[data-profile-photo]").val("");
      photoData = "";
      refreshAndSaveLater();
    });

    $builder.find("[data-profile-photo]").on("change", function () {
      const file = this.files && this.files[0];
      if (!file) {
        return;
      }
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        setStatus("Choose a PNG, JPG, or WebP image.", true);
        $(this).val("");
        return;
      }
      if (file.size > maxPhotoBytes) {
        setStatus("That image is larger than 1 MB. Choose a smaller photo.", true);
        $(this).val("");
        return;
      }
      const reader = new FileReader();
      reader.addEventListener("load", function () {
        if (typeof reader.result !== "string") {
          setStatus("The photo could not be previewed. Try another image.", true);
          return;
        }
        photoData = reader.result;
        refreshAndSaveLater();
      });
      reader.addEventListener("error", function () {
        setStatus("The photo could not be read. Try another image.", true);
      });
      reader.readAsDataURL(file);
    });

    const savedData = loadSavedData();
    restoreData(savedData);
    setStep(0);
    if (!savedLoadFailed) {
      setStatus(Object.keys(savedData).length ?
        "Loaded your saved draft from this browser." :
        "Draft is blank. Changes save automatically in this browser.", false);
    }
  }
});
