import type {
  Action, BasicDataFilter, BorderRegion, Button, Checkbox, Colour, ComponentKind, Constraints,
  CopyCommand, DataInsert, DataViewFunction, DataViewSelection, DynamicAction, Font, Image,
  InlineLayout, JSONActions, Label, Layout, Log, MenuItem, OpenCommand, Picker, PickerFunction,
  PickerItem, Position, PreprocessingText, Progress, Pulse, ShareCommand, TextArea, TextAreaFunction,
  TextBehaviour, TextField, Toolbar, ViewBase, WebKitViewFunction, Window, WindowFunction,
} from 'alfred-ui-types/schema';

type Static<T> = Exclude<NonNullable<T>, PreprocessingText>;

const layouts = ['stack', 'border', 'grid', 'inline', 'form', 'flex'] as const satisfies readonly Layout[];
const regions = ['top', 'right', 'bottom', 'left', 'centre'] as const satisfies readonly BorderRegion[];
const positions = [
  'fit', 'centre', 'top', 'right', 'bottom', 'left', 'topright', 'bottomright', 'bottomleft', 'topleft',
] as const satisfies readonly Position[];
const stretches = ['none', 'horizontal', 'vertical'] as const satisfies readonly Static<Constraints['stretch']>[];
const directions = ['horizontal', 'vertical'] as const satisfies readonly Static<InlineLayout['direction']>[];
const windowAppearances = ['automatic', 'light', 'dark'] as const satisfies readonly Static<Window['appearance']>[];
const viewAppearances = ['inherit', 'light', 'dark'] as const satisfies readonly Static<ViewBase['appearance']>[];
const toolbars = ['unified', 'unifiedcompact'] as const satisfies readonly Static<Toolbar['type']>[];
const shapes = ['auto', 'capsule', 'roundedrectangle', 'circle'] as const satisfies readonly Static<Button['bordershape']>[];
const pickerShapes = ['auto', 'capsule', 'roundedrectangle'] as const satisfies readonly Static<Picker['bordershape']>[];
const buttonEffects = ['default', 'glass'] as const satisfies readonly Static<Button['effect']>[];
const checkbox = [true, false] as const satisfies readonly Static<Checkbox['checked']>[];
const labelLineBreaks = [
  'truncatehead', 'truncatemiddle', 'truncatetail', 'wordwrap', 'charwrap', 'clip',
] as const satisfies readonly Static<Label['linebreak']>[];
const alignments = ['left', 'right', 'centre', 'justify', 'natural'] as const satisfies readonly Static<Label['textalign']>[];
const pickerItems = ['item', 'separator'] as const satisfies readonly Static<PickerItem['type']>[];
const textFieldLineBreaks = ['scroll', 'wrap'] as const satisfies readonly Static<TextField['linebreak']>[];
const textAreaBorders = ['bezel', 'solid', 'none'] as const satisfies readonly Static<TextArea['bordertype']>[];
const textModes = ['replace', 'append', 'prepend', 'replacelast'] as const satisfies readonly Static<TextBehaviour['mode']>[];
const textScroll = ['none', 'auto', 'start', 'end'] as const satisfies readonly Static<TextBehaviour['scroll']>[];
const progress = ['linear', 'round'] as const satisfies readonly Static<Progress['style']>[];
const selectionWrap = ['none', 'vertical'] as const satisfies readonly Static<DataViewSelection['wrap']>[];
const filters = [
  'exactfromstartorwhitespace', 'exactfromstart', 'wordmatchanyorder', 'wordmatchsequential',
] as const satisfies readonly Static<BasicDataFilter['matchmode']>[];
const insertion = ['before', 'after'] as const satisfies readonly Static<DataInsert['position']>[];
const fontSizes = [
  12, 'default', 'hairline', 'extrasmall', 'small', 'medium', 'large', 'extralarge', 'ginormous',
] as const satisfies readonly Static<Font['size']>[];
const monospace = [true, false, 'digits'] as const satisfies readonly Static<Font['monospaced']>[];
const fontWeights = [
  'ultralight', 'thin', 'light', 'regular', 'medium', 'semibold', 'bold', 'heavy', 'black',
] as const satisfies readonly Static<Font['weight']>[];
const fontWidths = ['compressed', 'condensed', 'standard', 'expanded'] as const satisfies readonly Static<Font['width']>[];
const images = ['file', 'fileicon', 'filetypeicon', 'symbol'] as const satisfies readonly Static<Image['type']>[];
const menuKind = ['text', 'separator'] as const satisfies readonly Static<MenuItem['type']>[];
const menuStates = ['off', 'on', 'mixed'] as const satisfies readonly Static<MenuItem['state']>[];
const actions = ['script', 'json', 'log', 'function'] as const satisfies readonly Exclude<Action, DynamicAction>['type'][];
const copyKinds = ['text', 'file', 'url'] as const satisfies readonly Static<CopyCommand['type']>[];
const openKinds = ['file', 'url'] as const satisfies readonly Static<OpenCommand['type']>[];
const shareKinds = ['file', 'url'] as const satisfies readonly Static<ShareCommand['type']>[];
const pulseModes = ['delay', 'regular'] as const satisfies readonly Static<Pulse['intervalmode']>[];
const levels = ['none', 'error', 'warning', 'info', 'debug', 'verbose', 'all'] as const satisfies readonly Static<Log['level']>[];

const getterKinds = [
  'view', 'label', 'button', 'checkbox', 'picker', 'textfield', 'passwordfield', 'textarea',
  'markdownarea', 'progress', 'imageview', 'dataview', 'webkitview', 'file', 'template',
] as const satisfies readonly ComponentKind[];
const commands = [
  'variables', 'pulse', 'remove', 'insert', 'update', 'replace', 'sheet', 'share', 'sound',
  'speak', 'copy', 'open', 'opendialog', 'window', 'notification', 'functions', 'popupmenu', 'finish',
] as const satisfies readonly (keyof JSONActions)[];
const pickerFunctions = ['selectfirst', 'selectlast', 'selectprevious', 'selectnext'] as const satisfies readonly PickerFunction[];
const textAreaFunctions = ['scrolltop', 'scrollbottom', 'caretstart', 'caretend'] as const satisfies readonly TextAreaFunction[];
const dataViewFunctions = [
  ...pickerFunctions, 'filterdata', 'scrolltop', 'scrollbottom', 'selectup', 'selectdown',
  'selectleft', 'selectright', 'selectnone',
] as const satisfies readonly DataViewFunction[];
const webKitFunctions = ['back', 'forward', 'reload'] as const satisfies readonly WebKitViewFunction[];
const windowFunctions = ['close', 'zoom', 'minimise'] as const satisfies readonly WindowFunction[];
const colours = ['#aa4488', '#aa448855', 'rgb(12, 34, 56, 0.5)', 'hsv(180, 12, 40)', 'systemOrangeColor', 'accent'] as const satisfies readonly Colour[];

void [layouts, regions, positions, stretches, directions, windowAppearances, viewAppearances,
  toolbars, shapes, pickerShapes, buttonEffects, checkbox, labelLineBreaks, alignments, pickerItems,
  textFieldLineBreaks, textAreaBorders, textModes, textScroll, progress, selectionWrap, filters,
  insertion, fontSizes, monospace, fontWeights, fontWidths, images, menuKind, menuStates, actions,
  copyKinds, openKinds, shareKinds, pulseModes, levels, getterKinds, commands, pickerFunctions,
  textAreaFunctions, dataViewFunctions, webKitFunctions, windowFunctions, colours];
