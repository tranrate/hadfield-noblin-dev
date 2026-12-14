import {Plot, Node, Mark, Schema, ValidationError, ChangeSet} from "wordgard/doc"
import {Doc, Figure, CaptionedFigure, Paragraph, Heading} from "wordgard/types"
import {heading, paragraph} from "wordgard/schema"
import {Wordgard, menuBar} from "wordgard/editor"
import {GardSelection, GardState} from "wordgard/state"
import {Command, Menu, setTextblockType} from "wordgard/command"
import {history, undo, redo, undoDepth, redoDepth} from "wordgard/history"

var projectId;
var projectName = "";

const ProjectContent = Node.Group.define();
const Project = Plot.defineDoc({
  blockContent: ProjectContent,
  orientation: "row",
  canBeEmpty: true,
});

const Card = Plot.define("Card", {
  blockContent: Node.Group.Content,
  group: ProjectContent,
  shape: {element: "div"},
  cursorBarrier: true,
});

const insertCard = (wg) => {
  let {from, to} = wg.state.selection.replacementRange;
  return {
    changes: {from, to, insert: [Card], fit: true},
    scrollIntoView: true,
    selection: (cx, changes) => {
      let found = changes.findInserted(tag => tag.isTextblock);
      return found == null ? null : GardSelection.near(cx, found, 1, 1);
    },
  };
};

const TextSize = Mark.Type.define("TextSize", {
  target: Node.Group.Textblock,
  keepOnSplit: true,
  keepOnTypeChange: true,
  validate: val => {
    if (val != "small" && val != "medium" && val != "large") throw new ValidationError(`Invalid textsize value: ${val}`)
  },
  shape: {attribute: "class", value: param => param == "medium" ? null : param}
});

const hnStyles = Wordgard.styles({
  "h1": { 
    fontSize: "var(--md-sys-typescale-display-medium-font-size)",
    fontWeight: "var(--md-sys-typescale-display-medium-font-weight)",
    lineHeight: "var(--md-sys-typescale-display-medium-line-height)",
    letterSpacing: "var(--md-sys-typescale-display-medium-tracking)",
  },
  "h1.large": { 
    fontSize: "var(--md-sys-typescale-display-large-font-size)",
    fontWeight: "var(--md-sys-typescale-display-large-font-weight)",
    lineHeight: "var(--md-sys-typescale-display-large-line-height)",
    letterSpacing: "var(--md-sys-typescale-display-large-tracking)",
  },
  "h1.small": { 
    fontSize: "var(--md-sys-typescale-display-small-font-size)",
    fontWeight: "var(--md-sys-typescale-display-small-font-weight)",
    lineHeight: "var(--md-sys-typescale-display-small-line-height)",
    letterSpacing: "var(--md-sys-typescale-display-small-tracking)",
  },
  "h2": { 
    fontSize: "var(--md-sys-typescale-headline-medium-font-size)",
    fontWeight: "var(--md-sys-typescale-headline-medium-font-weight)",
    lineHeight: "var(--md-sys-typescale-headline-medium-line-height)",
    letterSpacing: "var(--md-sys-typescale-headline-medium-tracking)",
  },
  "h2.large": { 
    fontSize: "var(--md-sys-typescale-headline-large-font-size)",
    fontWeight: "var(--md-sys-typescale-headline-large-font-weight)",
    lineHeight: "var(--md-sys-typescale-headline-large-line-height)",
    letterSpacing: "var(--md-sys-typescale-headline-large-tracking)",
  },
  "h2.small": { 
    fontSize: "var(--md-sys-typescale-headline-small-font-size)",
    fontWeight: "var(--md-sys-typescale-headline-small-font-weight)",
    lineHeight: "var(--md-sys-typescale-headline-small-line-height)",
    letterSpacing: "var(--md-sys-typescale-headline-small-tracking)",
  },
  "h3": { 
    fontSize: "var(--md-sys-typescale-title-medium-font-size)",
    fontWeight: "var(--md-sys-typescale-title-medium-font-weight)",
    lineHeight: "var(--md-sys-typescale-title-medium-line-height)",
    letterSpacing: "var(--md-sys-typescale-title-medium-tracking)",
  },
  "h3.large": { 
    fontSize: "var(--md-sys-typescale-title-large-font-size)",    fontWeight: "var(--md-sys-typescale-title-large-font-weight)",
    lineHeight: "var(--md-sys-typescale-title-large-line-height)",
    letterSpacing: "var(--md-sys-typescale-title-large-tracking)",
  },
  "h3.small": { 
    fontSize: "var(--md-sys-typescale-title-small-font-size)",
    fontWeight: "var(--md-sys-typescale-title-small-font-weight)",
    lineHeight: "var(--md-sys-typescale-title-small-line-height)",
    letterSpacing: "var(--md-sys-typescale-title-small-tracking)",
  },
  "p": { 
    fontSize: "var(--md-sys-typescale-body-medium-font-size)",
    fontWeight: "var(--md-sys-typescale-body-medium-font-weight)",
    lineHeight: "var(--md-sys-typescale-body-medium-line-height)",
    letterSpacing: "var(--md-sys-typescale-body-medium-tracking)",
  },
  "p.large": { 
    fontSize: "var(--md-sys-typescale-body-large-font-size)",
    fontWeight: "var(--md-sys-typescale-body-large-font-weight)",
    lineHeight: "var(--md-sys-typescale-body-large-line-height)",
    letterSpacing: "var(--md-sys-typescale-body-large-tracking)",
  },
  "p.small": { 
    fontSize: "var(--md-sys-typescale-body-small-font-size)",
    fontWeight: "var(--md-sys-typescale-body-small-font-weight)",
    lineHeight: "var(--md-sys-typescale-body-small-line-height)",
    letterSpacing: "var(--md-sys-typescale-body-small-tracking)",
  },
  "wg-content": {
    display: "flex",
    flexWrap: "wrap",
  },
  "img": {
    maxWidth: "375px",
    maxHeight: "760px",
  },
  "figure": {
    margin: "5px",
  },
  "div": {
    margin: "5px",
    width: "343px",
    minHeight: "400px",
    boxShadow: "var(--md-sys-elevation-level1)",
    backgroundColor: "var(--md-sys-color-surface-container-low)",
    contain: "content",
    padding: "0 16px",
  },
});

const setTextSize = ({state}, siz) => {
  let {schema} = state.doc
  let changes = [], lastBlock = -1
  for (let {from, to} of state.selection.ranges) {
    state.doc.iterate(from, to, (node, pos, parent) => {
      if (node.isPlot && node.isTextblock && pos > lastBlock) {
        let block = state.doc.resolveNode(pos);
        let cur = block.node.tag.mark(TextSize);
        if (cur != siz && schema.markAllowed(TextSize, block.node.type))
          changes.push(siz ? {from: block.before, add: TextSize.of(siz)} : {from: block.before, remove: TextSize.of(cur)});
        lastBlock = pos;
      };
    });
  };
  if (!changes.length) return false;
  return {
    changes,
  };
}

const styleEl = document.getElementById("textstyle");
const sizeEl = document.getElementById("size");
const undoEl = document.getElementById("undo");
const redoEl = document.getElementById("redo");
const imageEl = document.getElementById("image");
const imgInputEl = document.getElementById("image-input");
const cardEl = document.getElementById("card");

const editorEl = document.getElementById("editor");
function createEditor(doc) {
  editorEl.innerHTML = "";
  return Wordgard.create({
    doc: doc,
    config: [
      GardState.schemaElement.of(Figure),
      GardState.schemaElement.of(CaptionedFigure),
      GardState.schemaElement.of(Card),
      GardState.schemaElement.of(Heading),
      heading.keyBindings,
      heading.createOnHash,
      GardState.schemaElement.of(Paragraph),
      paragraph.keyBinding,
      GardState.schemaElement.of(TextSize),
      GardState.schemaElement.of(
        Schema.Override.nodeGroup(Figure, ProjectContent)),
      GardState.schemaElement.of(
        Schema.Override.nodeGroup(CaptionedFigure, ProjectContent)),
      GardState.schemaElement.of(Project),
      history(),    // Enable the undo history
      hnStyles,
      Wordgard.updateListener.of((update) => {
        let state = update.state;
        let styles = [], sizes = [], lastBlock = -1
        for (let {from, to} of state.selection.ranges) {
          state.doc.iterate(from, to, (node, pos, parent) => {
            if (node.isPlot && node.isTextblock && pos > lastBlock) {
              let tag = state.doc.resolveNode(pos).node.tag;
              let blockstyle;
              if (tag.type.name == "Heading")
                blockstyle = tag.param == 1 ? "display" : tag.param == 2 ? "headline" : "title"
              else if (tag.type.name == "Paragraph") blockstyle = "body";
              if (blockstyle && !styles.includes(blockstyle)) styles.push(blockstyle)
              let blocksize = tag.mark(TextSize);
              if (!blocksize) blocksize = "medium";
              if (!sizes.includes(blocksize)) sizes.push(blocksize);
              lastBlock = pos;
            };
          });
        };
        if (styles.length == 0) {
          styleEl.value = "------";
          styleEl.setAttribute("disabled", "true");
        } else {
          styleEl.removeAttribute("disabled");
          if (styles.length == 1) styleEl.value = styles[0]
          else styleEl.value = "------"
        };
        if (sizes.length == 0) {
          sizeEl.value = "------";
          sizeEl.setAttribute("disabled", "true");
        } else {
          sizeEl.removeAttribute("disabled");
          if (sizes.length == 1) sizeEl.value = sizes[0]
          else sizeEl.value = "------"
        };
        if (undoDepth(state) > 0) undoEl.removeAttribute("disabled")
          else undoEl.setAttribute("disabled", "true");
        if (redoDepth(state) > 0) redoEl.removeAttribute("disabled")
          else redoEl.setAttribute("disabled", "true");
      })
    ],
    parent: editorEl,
  });
};

let editor = createEditor({
  content: [{
    "type": "Card",
    "content": [{"type": "Heading", "param": 3, "content": []}]
  }],
  type: "Doc"
});

let textDisplay = Command.bind(setTextblockType, Heading.of(1));
let textHeadline = Command.bind(setTextblockType, Heading.of(2));
let textTitle = Command.bind(setTextblockType, Heading.of(3));
let textBody = Command.bind(setTextblockType, Paragraph);
styleEl.addEventListener("mousedown", (event) => {
  event.preventDefault(); 
});
styleEl.addEventListener("change", ev => {
  if (ev.target.value == "display") { 
    Command.dispatch(editor, textDisplay);
  } else if (ev.target.value == "headline") {
    Command.dispatch(editor, textHeadline);
  } else if (ev.target.value == "title") {
    Command.dispatch(editor, textTitle);
  } else {
    Command.dispatch(editor, textBody);
  };
  editor.focus();
});

let textSmall = Command.bind(setTextSize, "small");
let textMedium = Command.bind(setTextSize, "medium");
let textLarge = Command.bind(setTextSize, "large");
sizeEl.addEventListener("mousedown", (event) => {
  event.preventDefault(); 
});
sizeEl.addEventListener("change", ev => {
  if (ev.target.value == "small") { 
    Command.dispatch(editor, textSmall);
  } else if (ev.target.value == "medium") {
    Command.dispatch(editor, textMedium);
  } else {
    Command.dispatch(editor, textLarge);
  };
});

let undoCmd =  Command.bind(undo);
undoEl.addEventListener("mousedown", (event) => {
  event.preventDefault(); 
});
undoEl.addEventListener("click", ev => {
  Command.dispatch(editor, undoCmd);
});

let redoCmd =  Command.bind(redo);
redoEl.addEventListener("mousedown", (event) => {
  event.preventDefault(); 
});
redoEl.addEventListener("click", ev => {
  Command.dispatch(editor, redoCmd);
});

imageEl.addEventListener("mousedown", (event) => {
  event.preventDefault(); 
});
imageEl.addEventListener("click", ev => {
  imgInputEl.value = "";
  imgInputEl.click();
});
imgInputEl.addEventListener("change", handleFiles);
function handleFiles() {
  let filenames = [];
  Promise.all(Iterator.from(this.files).map(
    file => uploadFile(file)
    .then(filename => {
      const sel = editor.state.sel;
      const tag = Figure.of(filename, []);
      const change = {
        from: sel.from.pos,
        to: sel.to.pos,
        insert: [tag],
        fit: true,
      };
      let changes = ChangeSet.create(editor.state.doc, change);
      let pos = changes.findInserted(t => t == tag);
      editor.dispatch({
        changes: change,
        selection: GardSelection.node(pos, tag),
      });
    }))
  );
};
async function uploadFile(file) {
  const fd = new FormData();
  fd.append('upload', file, file.name);
  const response = await fetch('../upload', { method: 'POST', body: fd});
  const res = await response.json();
  return res.storedFilename;
}

let insCard =  Command.bind(insertCard);
cardEl.addEventListener("mousedown", (event) => {
  event.preventDefault(); 
});
cardEl.addEventListener("click", ev => {
  Command.dispatch(editor, insCard);
});

const dialog = document.getElementById("dialog");
const subtitle = document.getElementById("subtitle");
function setProjectName(newName) {
  projectName = newName;
  subtitle.innerText =  "Edit Project " + newName;
};

const newProjectContent =
  document.getElementById("new-project-template").content;
document.getElementById("menu-new-project")
  .addEventListener("click", async ev => {
    const content = document.importNode(newProjectContent, true);
    const newProject = content.getElementById("new-project");
    const newName = content.getElementById("new-project-name");
    const newForm = content.getElementById("new-project-form");
    const newProjectError = content.getElementById("new-project-error");
    newProject.addEventListener("click", async ev => {
      if (newName.value == "") {
        newProjectError.innerText = "Project name is required";
        newForm.setAttribute("error", "");
        return;
      };
      const response = await fetch('../project', {
        method: 'POST',
        headers: {'Content-Type': 'application/json; charset=utf-8'},
        body: JSON.stringify({name: newName.value}),
      });
      const res = await response.json();
      if (res.success) {
        projectId = res.projectId;
        setProjectName(newName.value);
        editor = createEditor({
          content: [{
            "type": "Card",
            "content": [{"type": "Heading", "param": 3, "content": []}]
          }],
          type: "Doc"
        });
        await dialog.hide("ok");
      } else if (res.reason === "Project already exists") {
        newProjectError.innerText = "Project already exists";
        newForm.setAttribute("error", "");
      };
    });
    newName.addEventListener("input", (ev) => {
      newForm.removeAttribute("error");
    });
    dialog.replaceChildren(content);
    dialog.show();
  });

const openProjectContent =
  document.getElementById("open-project-template").content;
document.getElementById("menu-open-project")
  .addEventListener("click", async ev => {
    const content = document.importNode(openProjectContent, true);
    const openName = content.getElementById("open-project-name");
    const openProject = content.getElementById("open-project");
    const openForm = content.getElementById("open-project-form");
    const response = await fetch('../project.json');
    const res = await response.json();
    res.forEach (el => {
      const option = document.createElement("m3e-option");
      option.textContent = el.project_name;
      option.value = el.id;
      openName.appendChild(option);
    });
    openProject.addEventListener("click", async ev => {
      if (openName.value === null) {
        openForm.setAttribute("error", "");
      } else {
        const response1 = await fetch('../project-version/' + openName.value);
        const res1 = await response1.json();
        const slides = res1.length == 0 ?
          [{
            "type": "Card",
            "content": [{"type": "Heading", "param": 3, "content": []}]
          }] :
          JSON.parse(res1[0].slides);
        projectId = openName.value;
        setProjectName(openName.selected[0].textContent);
        editor = createEditor({content: slides, type: "Doc"});
        await dialog.hide("ok");
      }; 
    });
    openName.addEventListener("change", (ev) => {
      openForm.removeAttribute("error");
    });
    dialog.replaceChildren(content);
    dialog.show();
  });
  
const saveAsProjectContent =
  document.getElementById("save-as-project-template").content;
const saveAsDialog = async ev => {
  const content = document.importNode(saveAsProjectContent, true);
  const saveAsProject = content.getElementById("save-as-project");
  const saveAsName = content.getElementById("save-as-project-name");
  const saveAsForm = content.getElementById("save-as-project-form");
  saveAsProject.addEventListener("click", async ev => {
    const response = await fetch('../project', {
      method: 'POST',
      headers: {'Content-Type': 'application/json; charset=utf-8'},
      body: JSON.stringify({name: saveAsName.value}),
    });
    const res = await response.json();
    if (res.success) {
      projectId = res.projectId;
      const response1 = await fetch('../project-version', {
        method: 'POST',
        headers: {'Content-Type': 'application/json; charset=utf-8'},
        body: JSON.stringify({
          projectId: projectId,
          slides: editor.state.doc.toJSON().content
        }),
      });
      const res1 = await response1.json();
      if (res1.success) {
        await dialog.hide("ok");
      };
    } else if (res.reason === "Project already exists") {
      saveAsForm.setAttribute("error", "");
    };
  });
  saveAsName.addEventListener("input", (ev) => {
    saveAsForm.removeAttribute("error");
  });
  dialog.replaceChildren(content);
  dialog.show();
};

document.getElementById("menu-save-as-project")
  .addEventListener("click", saveAsDialog);
  
document.getElementById("menu-save-project").addEventListener("click",
  async ev => {
    if (projectName == "") {
      saveAsDialog(ev);
    } else {
      const response = await fetch('../project-version', {
        method: 'POST',
        headers: {'Content-Type': 'application/json; charset=utf-8'},
        body: JSON.stringify({
          projectId: projectId,
          slides: editor.state.doc.toJSON().content,
        }),
      });
      const res = await response.json();
      if (res.success) {
        M3eSnackbar.open("Project " + projectName + " saved", true);
      };
    };
});

