// =============================================================
// Batch StarNet2 on comet-aligned subs WITH a protected mask
// PixInsight 1.9  (no PixelMath; uses real mask assignment)
// =============================================================

// ---- USER PATHS (use forward slashes) ----
var INPUT_DIR  = "C:/Users/jujum/Desktop/Script Test/Comet Aligned";
var OUTPUT_DIR = "C:/Users/jujum/Desktop/Script Test/Starless Test";
var MASK_PATH  = "C:/Users/jujum/Desktop/Script Test/Comet Mask.xisf";

// ---- SETTINGS ----
var LINEAR_INPUT   = true;   // your subs are linear
var STARNET_STRIDE = 256;    // default stride
// IMPORTANT: In PixInsight masks, **black protects** and **white allows** processing.
// If your mask shows the nucleus as **red** when you "Show Mask" manually, it's protected.
// If you need the opposite, flip this:
var INVERT_MASK = false;     // set true to invert the mask assignment

// ---- Helpers ----
function toForwardSlashes(p){ return p.replace(/\\/g,"/"); }
INPUT_DIR  = toForwardSlashes(INPUT_DIR);
OUTPUT_DIR = toForwardSlashes(OUTPUT_DIR);
MASK_PATH  = toForwardSlashes(MASK_PATH);

function log(s){ Console.writeln(s); }
function warn(s){ Console.warningln(s); }
function fail(s){ throw new Error(s); }

// Ensure output directory exists
if (!File.directoryExists(OUTPUT_DIR)) {
  if (!File.createDirectory(OUTPUT_DIR))
    fail("Cannot create output directory: " + OUTPUT_DIR);
}

// Open mask once
var maskWins = ImageWindow.open(MASK_PATH);
if (maskWins.length < 1)
  fail("Failed to open mask: " + MASK_PATH);

var maskWin  = maskWins[0];
var maskView = maskWin.mainView;

// Collect input files (xisf/fits/fit)
function listInputs(dir) {
  var exts = ["xisf","fits","fit","XISF","FITS","FIT"];
  var files = [];
  for (var i=0;i<exts.length;++i) {
    var pattern = dir + "/*." + exts[i];
    var f = File.findFileNames(pattern);
    for (var k=0;k<f.length;++k) files.push(f[k]);
  }
  return files;
}
var inputs = listInputs(INPUT_DIR);
if (inputs.length < 1)
  fail("No input images found in: " + INPUT_DIR);

// Configure StarNet2
var SN = new StarNet2;
SN.linear = LINEAR_INPUT;
SN.stride = STARNET_STRIDE;
SN.mask = false; // don't generate a star mask file

// Process each file
for (var i=0; i<inputs.length; ++i) {
  var inPath = inputs[i];
  var fi = new FileInfo(inPath);
  var base = fi.nameWithoutExtension;
  var outPath = OUTPUT_DIR + "/" + base + "_starless.xisf";

  log( format("[%d/%d] %s", i+1, inputs.length, inPath) );

  // Open target image
  var wins = ImageWindow.open(inPath);
  if (wins.length < 1) { warn("  !! Skipping (cannot open): " + inPath); continue; }
  var win  = wins[0];
  var view = win.mainView;

  try {
    // Assign mask programmatically
    // Note: ImageWindow has mask properties/methods in PJSR 1.9:
    //   setMask(View), maskEnabled, maskVisible, maskInverted
    win.setMask(maskView);              // attach the mask
    win.maskEnabled  = true;            // enable protection
    win.maskVisible  = false;           // don't need to show it while batching
    win.maskInverted = INVERT_MASK;     // toggle if your polarity is opposite

    // Run StarNet2 (respects active mask protection)
    SN.executeOn(view);

    // Save result (forceSaveAs to avoid overwrite prompts)
    if (!win.saveAs(outPath, false, false, true, false))
      fail("Save failed: " + outPath);

    log("  -> Saved: " + outPath);
  } catch (e) {
    warn("  !! Error on: " + inPath + " :: " + e);
  } finally {
    // Detach mask and close to free memory
    try { win.removeMask(); } catch(_) {}
    win.close();
  }
}

// Close mask (optional)
try { maskWin.close(); } catch(_) {}

Console.noteln("Done. Processed " + inputs.length + " image(s).");
