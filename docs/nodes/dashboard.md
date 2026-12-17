# Dashboard Nodes

The nodes of [node-red-dashboard](https://flows.nodered.org/node/node-red-dashboard), drawn on the display of the MCU. [Dashboard](../guide/dashboard.md) explains how to build flows that use them. Each node is documented in the Help tab of the Node-RED editor's sidebar.

Implemented features are checked. The images show each node on a Moddable Six, with a display of 240 x 320 pixels.

## Layout

The dashboard is laid out as it is in Node-RED: tabs contain groups, and groups contain nodes on a grid. On the MCU, one unit of the grid is 40 pixels. A group that is 6 units wide fills a display 240 pixels wide.

- [X] Tabs. When there is more than one, tap the title bar to select another
- [X] "Title bar" of the dashboard, shown or hidden
- [X] Groups, with "Display group name" and "Allow group to be collapsed"
- [X] Order of tabs, groups, and nodes
- [X] Width and height of nodes, in units. Auto is the width of the group
- [X] Colors of the dashboard theme
- [X] A tab taller than the display scrolls vertically
- [X] A group wider than the display scrolls horizontally
- [ ] Sizes in the Site settings. A unit is always 40 pixels
- [ ] Tab icons
- [ ] Font of the theme. The font is Roboto. To use another font that is part of the project, set `DASHBOARD_FONT` to its name, in an environment variable of the flow or in the `config` of the manifest

The Class of a node selects a template registered by the project to draw it. See [Templates](../guide/dashboard.md#templates).

## Button

<img class="node" src="../images/nodes/ui-button.png" width="112" alt="button node"/>

<img src="../images/dashboard/button.png" width="240" alt="Button"/>

- [X] Label
- [X] Color and Background
- [X] Payload and Topic
- [X] "If `msg` arrives on input, emulate a button click"
- [ ] Icon
- [ ] Tooltip

## Dropdown

<img class="node" src="../images/nodes/ui-dropdown.png" width="152" alt="dropdown node"/>

<img src="../images/dashboard/dropdown.png" width="240" alt="Dropdown"/>

- [X] Label and Placeholder
- [X] Options, each with a label and a value
- [X] `msg.payload` selects the option with that value
- [X] "If `msg` arrives on input, pass through to output"
- [X] Topic
- [ ] "Allow multiple selections from list"
- [ ] `msg.options` to change the options
- [ ] Tooltip

## Switch

<img class="node" src="../images/nodes/ui-switch.png" width="112" alt="switch node"/>

<img src="../images/dashboard/switch.png" width="240" alt="Switch"/>

- [X] Label
- [X] On Payload and Off Payload
- [X] `msg.payload` sets the switch
- [X] "If `msg` arrives on input, pass through to output"
- [X] Topic
- [ ] Custom icons and colors
- [ ] "Switch icon shows state of the input"
- [ ] Tooltip

## Slider

<img class="node" src="../images/nodes/ui-slider.png" width="112" alt="slider node"/>

<img src="../images/dashboard/slider.png" width="240" alt="Slider"/>

- [X] Label
- [X] Range: min, max, and step
- [X] Output "continuously while sliding" and "only on release"
- [X] `msg.payload` sets the slider
- [X] "If `msg` arrives on input, pass through to output"
- [X] Topic
- [ ] Vertical slider
- [ ] Tooltip

A value received in a message is converted to an integer.

## Numeric

<img class="node" src="../images/nodes/ui-numeric.png" width="132" alt="numeric node"/>

<img src="../images/dashboard/numeric.png" width="240" alt="Numeric"/>

- [X] Label
- [X] Range: min, max, and step
- [X] "Wrap value from max to min and min to max"
- [X] Hold a button to repeat
- [X] `msg.payload` sets the value
- [X] "If `msg` arrives on input, pass through to output"
- [X] Topic
- [ ] Value Format
- [ ] Tooltip

A value received in a message is converted to an integer.

## Text Input

<img class="node" src="../images/nodes/ui-text-input.png" width="132" alt="text input node"/>

<img src="../images/dashboard/text-input.png" width="240" alt="Text input"/>

Tap the field to enter text with a keyboard on the display. The message is sent when the keyboard's OK is tapped.

<img src="../images/dashboard/text-input-keyboard.png" width="240" alt="Keyboard on the display, below the text input"/>

- [X] Label
- [X] Mode: text input and password
- [X] `msg.payload` sets the text
- [X] "If `msg` arrives on input, pass through to output"
- [X] Topic
- [ ] Modes email, telephone, color, time, week, month, and number. They behave as text input
- [ ] Delay
- [ ] Tooltip

## Colour Picker

<img class="node" src="../images/nodes/ui-colour-picker.png" width="152" alt="colour picker node"/>

<img src="../images/dashboard/colour-picker.png" width="240" alt="Colour picker"/>

Tap the swatch to open the picker. It has a color wheel, and sliders for hue and lightness.

<img src="../images/dashboard/colour-picker-open.png" width="240" alt="Colour picker open, with a color wheel and hue and lightness sliders"/>

- [X] Label
- [X] Format: hex, hex8, rgb, hsl, and hsv
- [X] Send colour as string or object
- [X] "Show hue slider", "Show lightness slider", and "Show transparency slider"
- [X] `msg.payload` sets the color from an object with `r`, `g`, `b`, with `h`, `s`, `l`, or with `h`, `s`, `v`
- [X] `msg.payload` sets the color from a string: a hex value, `rgb()`, `hsl()`, `hsv()`, or a color name of Piu, e.g. `orange`
- [X] "If `msg` arrives on input, pass through to output"
- [X] Topic
- [ ] "Always show picker" and "Always show value field"
- [ ] Square picker

## Text

<img class="node" src="../images/nodes/ui-text.png" width="110" alt="text node"/>

<img src="../images/dashboard/text.png" width="240" alt="Text"/>

- [X] Label
- [X] Value Format, a Mustache template that has access to `msg`, e.g. <code v-pre>{{msg.payload}} °C</code>
- [X] Layouts: label and value at left, at center, at right, at the two sides, and one above the other
- [ ] HTML in the Value Format

<img src="../images/dashboard/text-layouts.png" width="240" alt="Text nodes with left, center, right, and column layouts"/>

## Gauge

<img class="node" src="../images/nodes/ui-gauge.png" width="110" alt="gauge node"/>

<img src="../images/dashboard/gauge.png" width="240" alt="Gauge"/> <img src="../images/dashboard/gauge-donut.png" width="240" alt="Donut gauge"/>

<img src="../images/dashboard/gauge-compass.png" width="240" alt="Compass gauge"/>

- [X] Types: Gauge, Donut, and Compass
- [X] Title and Units
- [X] Value Format, e.g. <code v-pre>{{value}}</code>
- [X] Range: min and max
- [X] Colour gradient and Sectors
- [ ] Type Level. It is drawn as a Gauge

When Height is auto, a gauge is half as tall as its group is wide, plus one unit for the title.

The Gauge node is available on the ESP32 family and in the simulator.

## Chart

<img class="node" src="../images/nodes/ui-chart.png" width="112" alt="chart node"/>

<img src="../images/dashboard/chart-line.png" width="240" alt="Line chart"/> <img src="../images/dashboard/chart-bar.png" width="240" alt="Bar chart"/>

<img src="../images/dashboard/chart-horizontal-bar.png" width="240" alt="Horizontal bar chart"/> <img src="../images/dashboard/chart-pie.png" width="240" alt="Pie chart"/>

<img src="../images/dashboard/chart-polar-area.png" width="240" alt="Polar area chart"/> <img src="../images/dashboard/chart-radar.png" width="240" alt="Radar chart"/>

- [X] Types: Line chart, Bar chart, Bar chart (H), Pie chart, Polar area chart, and Radar chart
- [X] Label
- [X] Y-axis min and max. Leave empty to fit the data
- [X] X-axis "last" duration and points, for a line chart
- [X] Series Colours
- [X] Blank label, shown when there is no data
- [X] `msg.payload` number adds a value. `msg.topic` is the series of a line chart, and the label of the other charts
- [X] `msg.payload` array replaces the data, in the `series`, `data`, `labels` format of the Dashboard
- [X] `msg.payload` empty array clears the chart
- [ ] Legend
- [ ] X-axis Label format. A line chart labels the first and last times as hours, minutes, and seconds
- [ ] Interpolate. Lines are linear
- [ ] Enlarge points
- [ ] Cutout, for a pie chart

The output of the Chart node is each message it receives. In Node-RED the output is the data of the chart.

The Chart node is available on the ESP32 family and in the simulator.

## Notification

<img class="node" src="../images/nodes/ui-toast.png" width="150" alt="notification node"/>

<img src="../images/dashboard/notification.png" width="240" alt="Notification at the top right of the display"/> <img src="../images/dashboard/dialog.png" width="240" alt="Dialog with Cancel and OK buttons"/>

- [X] Layout: Top Left, Top Right, Bottom Left, and Bottom Right show `msg.payload` for the Timeout. Tap to dismiss
- [X] Layout: OK / Cancel Dialog. The label of the button tapped is the payload of the output
- [X] Layout: OK / Cancel Dialog with Input. The text entered is the payload of the output
- [X] Timeout
- [X] Border highlight color
- [X] Default action label and Secondary action label
- [X] Topic
- [ ] "Accept raw HTML/JavaScript input"

## Template

<img class="node" src="../images/nodes/ui-template.png" width="132" alt="template node"/>

- [X] `msg.payload` is passed to the template that draws the node
- [ ] HTML

The Template node of the Dashboard allows desktop Node-RED dashboards to integrate HTML. There is no HTML on the MCU. On Node-RED MCU Edition the Template node selects a JavaScript class to draw instead of using HTML. It there's no corresponding class, the node is empty. See [Templates](../guide/dashboard.md#templates) for more details and an example.

## Spacer

- [X] Implemented

## Not Implemented

- Date picker
- Form
- Audio out
- UI control
- Link

> **Note**: The newer [Dashboard 2.0](https://dashboard.flowfuse.com) (`@flowfuse/node-red-dashboard`) is a different set of nodes. It is not supported.
