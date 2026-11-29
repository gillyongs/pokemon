const ghpages = require("gh-pages");
const Git = require("gh-pages/lib/git");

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
