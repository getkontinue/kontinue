# RichText component

A native and web compatible rich text editor component for React Native and React web applications.

Adapted from [https://github.com/nstfkc/tiptap-react-native-example/tree/main].


## Issues with @tiptap/extension-link

There is some odd transform issue that occures with the [@tiptap/extension-link](https://tiptap.dev/docs/editor/extensions/marks/link) extension. The source has some mapping to replace suspect whitespace characters with regular spaces. Something about this regex breaks the loading of the webview completely. I'm not sure if it's just a bug, or having unicode characters in the source code, but it completely refuses to load. It doesn't even throw an error, it just hangs. The patch below is required to fix this issue.

Reference: [https://github.com/ueberdosis/tiptap/blob/main/packages/extension-link/src/helpers/whitespace.ts]

```diff
diff --git a/dist/index.js b/dist/index.js
index bbc2f4d0d0c8d28a971155b155b94125842744e2..f6a827e90a3dc22aefef95e69dd70079837851b8 100644
--- a/dist/index.js
+++ b/dist/index.js
@@ -8,7 +8,7 @@ import { Plugin, PluginKey } from "@tiptap/pm/state";
 import { tokenize } from "linkifyjs";
 
 // src/helpers/whitespace.ts
-var UNICODE_WHITESPACE_PATTERN = "[\0- \xA0\u1680\u180E\u2000-\u2029\u205F\u3000]";
+var UNICODE_WHITESPACE_PATTERN = "\s";
```