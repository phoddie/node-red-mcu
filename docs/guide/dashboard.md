# Dashboard

The Dashboard nodes of Node-RED build a user interface from a flow: buttons, sliders, gauges, charts, and more. In Node-RED, the interface is a web page. On the MCU, it is drawn on the display connected to the MCU, and controlled by touch.

The nodes are those of [node-red-dashboard](https://flows.nodered.org/node/node-red-dashboard). Install them into the Node-RED editor, then configure and wire them as usual. Their [documentation](https://github.com/node-red/node-red-dashboard#readme) explains tabs, groups, and layout.

The interface is drawn with [Piu](https://moddable.com/documentation/piu/piu), the user interface framework of the Moddable SDK.

## Example

This flow is a thermostat. A Function node generates a temperature for the gauge and chart. A slider sets the target temperature, and a button resets it.

<img src="../images/flow-dashboard.png" width="608" alt="Flow with gauge, chart, slider, text, switch, numeric, and button nodes"/>

The nodes are in two tabs of the dashboard, Thermostat and Settings. This is how they appear on a Moddable Six, which has a 240 x 320 pixel display.

<img src="../images/dashboard-thermostat.png" width="240" alt="Thermostat tab with a gauge and a chart"/> <img src="../images/dashboard-settings.png" width="240" alt="Settings tab with a slider, text, switch, numeric, and button"/>

The colors come from the theme of the dashboard, set in the Node-RED editor.

## Requirements

A board with a display and touch input that the Moddable SDK supports, e.g. Moddable Six. The simulator works too.

## Building

With the MCU plugin, set "UI Support" to enabled in the options of the build configuration. More options appear for the display.

| Option | |
| :--- | :--- |
| Screen Pixel Format | Pixel format of the display, e.g. `rgb565le` |
| Screen Rotation | 0°, 90°, 180°, or 270° |
| CommandList, DisplayList | Memory for drawing. Increase for a complex interface |
| Touch count | Number of simultaneous touches |
| Render Buffer Size | Memory for rendering pixels |

From the command line, the manifests of the examples in [`examples/dashboard`](https://github.com/phoddie/node-red-mcu/tree/main/examples/dashboard) show how to build a project with Dashboard nodes.

## Nodes

The [Dashboard node reference](../nodes/dashboard.md) shows each supported node and lists its features. It also explains how the layout of tabs and groups fits the display.

## Templates

The Template node of the Dashboard allows desktop Node-RED dashboards to integrate HTML. There is no HTML on the MCU. On Node-RED MCU Edition the Template node selects a JavaScript class to draw instead of using HTML. It selects the class based on the  Class property in the Template node's editor. In Node-RED desktop, the Class is a CSS class to style the node. on the MCU, Class is the name of a Piu template registered by the project, used to draw the node.

```js
import { registerTemplate } from "ui_nodes";

registerTemplate("piu-switch-power", PowerSwitch);
```

The [`switch` example](https://github.com/phoddie/node-red-mcu/tree/main/examples/dashboard/switch) gives a switch, slider, and colour picker the look of a light switch this way.

The Template node of the Dashboard displays HTML in Node-RED. There's no HTML browser on the MCU, so a Template node is always drawn by a template selected by its Class. The [`weather` example](https://github.com/phoddie/node-red-mcu/tree/main/examples/dashboard/weather) uses a Template to display a weather icon.

Writing templates requires knowledge of [Piu](https://moddable.com/documentation/piu/piu) and building from the [command line](./mcconfig.md).

## Examples

| Example | |
| :--- | :--- |
| [`uitest`](https://github.com/phoddie/node-red-mcu/tree/main/examples/dashboard/uitest) | Most of the supported Dashboard nodes |
| [`weather`](https://github.com/phoddie/node-red-mcu/tree/main/examples/dashboard/weather) | Weather from OpenWeatherMap, with a custom template |
| [`switch`](https://github.com/phoddie/node-red-mcu/tree/main/examples/dashboard/switch) | Light switch with custom controls |
