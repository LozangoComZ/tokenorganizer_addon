const fs = require("node:fs");
const path = require("node:path");

async function build() {
  const fileName = process.argv[2] || "Lozango_Token_Organizer.mtlib";

  if (
    path.basename(fileName) !== fileName ||
    fileName === "." ||
    fileName === ".."
  ) {
    throw new Error("Enter only a file name, without a path.");
  }

  const outputDirectory = path.join(__dirname, "builds");
  const outputPath = path.join(outputDirectory, fileName);
  const sourcePath = path.join(__dirname, "src");

  await fs.promises.mkdir(outputDirectory, { recursive: true });

  const { ZipArchive } = await import("archiver");
  const output = fs.createWriteStream(outputPath);
  const archive = new ZipArchive({ zlib: { level: 9 } });
  const outputClosed = new Promise((resolve, reject) => {
    output.once("close", resolve);
    output.once("error", reject);
    archive.once("error", reject);
  });

  archive.pipe(output);
  archive.directory(sourcePath, false);
  await Promise.all([archive.finalize(), outputClosed]);

  console.log(`Archive created: ${outputPath}`);
}

build().catch((error) => {
  console.error("Failed to create archive:", error);
  process.exitCode = 1;
});