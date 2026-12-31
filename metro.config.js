const path = require("node:path");

const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require('nativewind/metro');
 
const config = getDefaultConfig(__dirname)

config.transformer.babelTransformerPath = require.resolve("react-native-svg-transformer");
config.resolver.assetExts = config.resolver.assetExts.filter((ext) => ext !== "svg");
config.resolver.sourceExts.push("svg");

// O site em web/ tem o próprio React: o app não pode enxergar aquela pasta
const webFolder = path.join(__dirname, "web").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
config.resolver.blockList = [config.resolver.blockList ?? []].flat().concat(new RegExp(`^${webFolder}[\\\\/].*`));
 
module.exports = withNativeWind(config, { input: './src/styles/global.css' }) 