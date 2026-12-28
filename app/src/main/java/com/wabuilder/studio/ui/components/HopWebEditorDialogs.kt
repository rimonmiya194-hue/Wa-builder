package com.wabuilder.studio.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wabuilder.studio.ui.FileEntry
import java.util.Locale

/**
 * Structured HTML/JS Insert Builders matching original HopWeb strings.xml:
 * Anchor, Image, Link, Meta, Script, Audio, Video, Table generator, Division, Style,
 * and JS helpers (alert, console.log, getElementById, createElement, etc.).
 */
@Composable
fun InsertElementDialog(
  onDismiss: () -> Unit,
  onInsert: (String) -> Unit
) {
  var showTableBuilder by remember { mutableStateOf(false) }

  if (showTableBuilder) {
    TableBuilderDialog(
      onDismiss = { showTableBuilder = false },
      onInsert = { html ->
        showTableBuilder = false
        onDismiss()
        onInsert(html)
      }
    )
    return
  }

  val items = remember {
    listOf(
      "HTML5 Boilerplate" to "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n  <title>Page</title>\n</head>\n<body>\n  \n</body>\n</html>",
      "Division (<div>)" to "<div class=\"\">\n  \n</div>",
      "Anchor (<a>)" to "<a href=\"https://\" target=\"_blank\" rel=\"noopener\">Link</a>",
      "Image (<img>)" to "<img src=\"\" alt=\"\">",
      "Link Stylesheet (<link>)" to "<link rel=\"stylesheet\" href=\"style.css\">",
      "Meta Tag (<meta>)" to "<meta name=\"description\" content=\"\">",
      "Script (<script>)" to "<script src=\"script.js\"></script>",
      "Style Tag (<style>)" to "<style>\n  \n</style>",
      "Audio (<audio>)" to "<audio src=\"\" controls></audio>",
      "Video (<video>)" to "<video src=\"\" controls width=\"100%\"></video>",
      "Table Builder (<table>)..." to "__TABLE__",
      "Line Break (<br>)" to "<br>",
      "Thematic Break (<hr>)" to "<hr>",
      "JS: Make Alert" to "alert(\"Hello\");",
      "JS: Make Log" to "console.log(\"\");",
      "JS: Find Element by ID" to "document.getElementById(\"\")",
      "JS: Find Elements by Class" to "document.getElementsByClassName(\"\")",
      "JS: Create Element" to "const el = document.createElement(\"div\");",
      "JS: Remove Element" to "element.remove();",
      "JS: String to Int" to "parseInt(str, 10)",
      "JS: String to Float" to "parseFloat(str)",
      "JS: Back Page" to "history.back();",
      "JS: Forward Page" to "history.forward();",
      "JS: Load Page" to "window.location.href = \"\";",
      "PHP Echo Block" to "<?php\n  echo \"Hello World!\";\n?>"
    )
  }

  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(20.dp),
    title = { Text("Insert", fontWeight = FontWeight.Bold) },
    text = {
      LazyColumn(modifier = Modifier.heightIn(max = 380.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        items(items) { (label, code) ->
          Surface(
            modifier = Modifier
              .fillMaxWidth()
              .clip(RoundedCornerShape(10.dp))
              .clickable {
                if (code == "__TABLE__") showTableBuilder = true
                else {
                  onDismiss()
                  onInsert(code)
                }
              },
            color = MaterialTheme.colorScheme.surfaceVariant,
            shape = RoundedCornerShape(10.dp)
          ) {
            Text(
              label,
              style = MaterialTheme.typography.bodyMedium,
              fontWeight = FontWeight.Medium,
              modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)
            )
          }
        }
      }
    },
    confirmButton = { TextButton(onClick = onDismiss) { Text("CLOSE") } }
  )
}

@Composable
private fun TableBuilderDialog(
  onDismiss: () -> Unit,
  onInsert: (String) -> Unit
) {
  var rows by remember { mutableStateOf("3") }
  var cols by remember { mutableStateOf("3") }
  var border by remember { mutableStateOf("1") }
  var width by remember { mutableStateOf("100%") }

  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(20.dp),
    title = { Text("Table", fontWeight = FontWeight.Bold) },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
          OutlinedTextField(
            value = rows, onValueChange = { rows = it },
            label = { Text("Rows") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            modifier = Modifier.weight(1f), singleLine = true
          )
          OutlinedTextField(
            value = cols, onValueChange = { cols = it },
            label = { Text("Columns") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            modifier = Modifier.weight(1f), singleLine = true
          )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
          OutlinedTextField(
            value = border, onValueChange = { border = it },
            label = { Text("Border") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            modifier = Modifier.weight(1f), singleLine = true
          )
          OutlinedTextField(
            value = width, onValueChange = { width = it },
            label = { Text("Width") },
            modifier = Modifier.weight(1f), singleLine = true
          )
        }
      }
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("CANCEL") } },
    confirmButton = {
      TextButton(onClick = {
        val r = rows.toIntOrNull()?.coerceIn(1, 20) ?: 2
        val c = cols.toIntOrNull()?.coerceIn(1, 12) ?: 2
        val b = border.toIntOrNull()?.coerceAtLeast(0) ?: 1
        val sb = StringBuilder()
        sb.append("<table border=\"$b\" width=\"${width.ifBlank { "100%" }}\">\n")
        for (i in 1..r) {
          sb.append("  <tr>\n")
          for (j in 1..c) {
            val tag = if (i == 1) "th" else "td"
            sb.append("    <$tag>Cell $i-$j</$tag>\n")
          }
          sb.append("  </tr>\n")
        }
        sb.append("</table>")
        onInsert(sb.toString())
      }) { Text("INSERT", fontWeight = FontWeight.Bold) }
    }
  )
}

@Composable
fun ColorPickerDialog(
  onDismiss: () -> Unit,
  onInsert: (String) -> Unit
) {
  var r by remember { mutableFloatStateOf(0f) }
  var g by remember { mutableFloatStateOf(123f) }
  var b by remember { mutableFloatStateOf(255f) }
  val color = Color(r.toInt(), g.toInt(), b.toInt())
  val hex = String.format(Locale.US, "#%02X%02X%02X", r.toInt(), g.toInt(), b.toInt())

  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(20.dp),
    title = { Text("Choose Color", fontWeight = FontWeight.Bold) },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Box(
          modifier = Modifier
            .fillMaxWidth()
            .height(64.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(color)
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(14.dp)),
          contentAlignment = Alignment.Center
        ) {
          Surface(shape = RoundedCornerShape(8.dp), color = Color.Black.copy(alpha = 0.45f)) {
            Text(
              hex,
              fontFamily = FontFamily.Monospace,
              color = Color.White,
              fontWeight = FontWeight.Bold,
              modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
            )
          }
        }
        Text("Red: ${r.toInt()}", style = MaterialTheme.typography.labelMedium)
        Slider(value = r, onValueChange = { r = it }, valueRange = 0f..255f, colors = SliderDefaults.colors(thumbColor = Color.Red, activeTrackColor = Color.Red))
        Text("Green: ${g.toInt()}", style = MaterialTheme.typography.labelMedium)
        Slider(value = g, onValueChange = { g = it }, valueRange = 0f..255f, colors = SliderDefaults.colors(thumbColor = Color(0xFF16A34A), activeTrackColor = Color(0xFF16A34A)))
        Text("Blue: ${b.toInt()}", style = MaterialTheme.typography.labelMedium)
        Slider(value = b, onValueChange = { b = it }, valueRange = 0f..255f, colors = SliderDefaults.colors(thumbColor = Color(0xFF2563EB), activeTrackColor = Color(0xFF2563EB)))
      }
    },
    dismissButton = { TextButton(onClick = onDismiss) { Text("CANCEL") } },
    confirmButton = {
      TextButton(onClick = { onDismiss(); onInsert(hex) }) {
        Text("INSERT", fontWeight = FontWeight.Bold)
      }
    }
  )
}

@Composable
fun StyleSnippetsDialog(
  onDismiss: () -> Unit,
  onInsert: (String) -> Unit
) {
  val props = remember {
    listOf(
      "Color" to "color: #000000;",
      "Background" to "background-color: #FFFFFF;",
      "Font Size" to "font-size: 16px;",
      "Font Weight" to "font-weight: bold;",
      "Margin" to "margin: 0;",
      "Padding" to "padding: 16px;",
      "Border" to "border: 1px solid #CDCDCD;",
      "Border Radius" to "border-radius: 12px;",
      "Width / Height" to "width: 100%;\nheight: auto;",
      "Position" to "position: relative;",
      "Display Flex Center" to "display: flex;\nalign-items: center;\njustify-content: center;",
      "Display Grid" to "display: grid;\ngrid-template-columns: repeat(2, 1fr);\ngap: 12px;",
      "Transition" to "transition: all 0.25s ease;",
      "Box Shadow" to "box-shadow: 0 6px 18px rgba(0,0,0,0.12);"
    )
  }

  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(20.dp),
    title = { Text("Style", fontWeight = FontWeight.Bold) },
    text = {
      LazyColumn(modifier = Modifier.heightIn(max = 360.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        items(props) { (title, css) ->
          Surface(
            modifier = Modifier
              .fillMaxWidth()
              .clip(RoundedCornerShape(10.dp))
              .clickable { onDismiss(); onInsert(css) },
            color = MaterialTheme.colorScheme.surfaceVariant,
            shape = RoundedCornerShape(10.dp)
          ) {
            Column(modifier = Modifier.padding(12.dp)) {
              Text(title, fontWeight = FontWeight.SemiBold, fontSize = 13.5.sp)
              Text(css.replace('\n', ' '), fontFamily = FontFamily.Monospace, fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
          }
        }
      }
    },
    confirmButton = { TextButton(onClick = onDismiss) { Text("CLOSE") } }
  )
}

@Composable
fun PickProjectFileDialog(
  title: String,
  files: List<FileEntry>,
  onDismiss: () -> Unit,
  onPick: (FileEntry) -> Unit
) {
  val onlyFiles = remember(files) { files.filter { !it.isDirectory } }
  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(20.dp),
    title = { Text(title, fontWeight = FontWeight.Bold) },
    text = {
      if (onlyFiles.isEmpty()) {
        Text("No files in project.", style = MaterialTheme.typography.bodyMedium)
      } else {
        LazyColumn(modifier = Modifier.heightIn(max = 360.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
          items(onlyFiles) { entry ->
            val (icon, tint) = fileIconInfo(entry.name, false)
            Row(
              modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .clickable { onDismiss(); onPick(entry) }
                .padding(horizontal = 8.dp, vertical = 10.dp),
              verticalAlignment = Alignment.CenterVertically
            ) {
              Icon(icon, contentDescription = entry.name, tint = tint, modifier = Modifier.size(22.dp))
              Spacer(Modifier.width(10.dp))
              Text(entry.path, style = MaterialTheme.typography.bodyMedium, maxLines = 1)
            }
          }
        }
      }
    },
    confirmButton = { TextButton(onClick = onDismiss) { Text("CLOSE") } }
  )
}

@Composable
fun WebDocsDialog(onDismiss: () -> Unit) {
  val refs = remember {
    listOf(
      "HTML5" to "<!DOCTYPE html>, <header>, <nav>, <main>, <section>, <article>, <aside>, <footer>, <form>, <canvas>, <video>, <audio>",
      "CSS3" to "display: flex / grid; gap; border-radius; box-shadow; transition; @keyframes; @media (max-width: 768px)",
      "JavaScript" to "const / let, arrow fn, querySelector(), addEventListener(), fetch(), async/await, localStorage, JSON.parse()",
      "PHP" to "<?php echo \$var; ?> — Requires PHP runtime server. Note: Native PHP binary is not bundled in this build.",
      "Viewport Meta" to "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">"
    )
  }
  AlertDialog(
    onDismissRequest = onDismiss,
    shape = RoundedCornerShape(20.dp),
    title = { Text("Document", fontWeight = FontWeight.Bold) },
    text = {
      Column(
        modifier = Modifier.verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(10.dp)
      ) {
        refs.forEach { (k, v) ->
          Surface(color = MaterialTheme.colorScheme.surfaceVariant, shape = RoundedCornerShape(12.dp)) {
            Column(modifier = Modifier.fillMaxWidth().padding(12.dp)) {
              Text(k, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
              Spacer(Modifier.height(4.dp))
              Text(v, style = MaterialTheme.typography.bodySmall, fontFamily = FontFamily.Monospace)
            }
          }
        }
      }
    },
    confirmButton = { TextButton(onClick = onDismiss) { Text("CLOSE") } }
  )
}
