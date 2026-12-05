/** Alfred UI Toolkit JSON 协议的纯类型入口。 */
export type * from './values.js';
export type * from './layouts.js';
export type * from './events.js';
export type * from './config.js';
export type {
  Accessibility, Button, ButtonBorderShape, Checkbox, Component, ComponentBase, ComponentUpdate,
  DataView, DataViewUpdateProperties, DynamicComponent, FileComponent, ImageView, Label,
  LabelLineBreak, MarkdownArea, PasswordField, Picker, PickerItem, Progress, TemplateComponent,
  TextAlign, TextArea, TextAreaBase, TextBehaviour, TextField, TextInputBase, TextInsets, View,
  ViewBase, ViewBorder, WebKitView,
} from './components.js';
export type * from './data.js';
export type * from './actions.js';
export type {
  ComponentConfigFor, ComponentFunctionsFor, ComponentGettersFor, ComponentKind, ComponentSpecMap,
  ComponentTriggersFor, ComponentUpdateFor,
} from './component-spec.js';
export type { ChildConstraints, PickerFor, SchemaAlfredUI, SchemaComponent, ViewFor } from './local.js';
