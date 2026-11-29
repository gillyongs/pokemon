const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const ghpages = require("gh-pages");
const Git = require("gh-pages/lib/git");

const TEST_MODE_PATH = path.resolve(__dirname, "../src/config/testMode.js");
const testModeSource = fs.readFileSync(TEST_MODE_PATH, "utf8");
const testModeTrueRegex = /export\s+let\s+testmode\s*=\s*true\s*;/;

if (testModeTrueRegex.test(testModeSource)) {
  console.log("[deploy] testmode가 true로 설정되어 있어 false로 변경 후 빌드를 다시 실행합니다.");
  fs.writeFileSync(TEST_MODE_PATH, testModeSource.replace(testModeTrueRegex, "export let testmode = false;"), "utf8");
  execSync("npm run build", { stdio: "inherit" });
}

const CHUNK_SIZE = 100;

const origRm = Git.prototype.rm;
Git.prototype.rm = function (files) {
  if (!Array.isArray(files) || files.length <= CHUNK_SIZE) {
    return origRm.call(this, files);
  }
  let chain = Promise.resolve(this);
  for (let i = 0; i < files.length; i += CHUNK_SIZE) {
    const chunk = files.slice(i, i + CHUNK_SIZE);
    chain = chain.then((git) => git.exec("rm", "--ignore-unmatch", "-r", "-f", "--", ...chunk));
  }
  return chain;
};

const origAdd = Git.prototype.add;
Git.prototype.add = function (files) {
  if (!Array.isArray(files) || files.length <= CHUNK_SIZE) {
    return origAdd.call(this, files);
  }
  let chain = Promise.resolve(this);
  for (let i = 0; i < files.length; i += CHUNK_SIZE) {
    const chunk = files.slice(i, i + CHUNK_SIZE);
    chain = chain.then((git) => git.exec("add", ...chunk));
  }
  return chain;
};

ghpages.publish("build", (err) => {
  if (err) {
    console.error(err);
    process.exit(1);
  }
  console.log("Published to gh-pages successfully!");
});
