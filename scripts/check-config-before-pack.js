'use strict';

/**
 * electron-builder's beforePack hook (see "build" in package.json): stops the build if appData/config.json, which is
 * copied into the packaged app as it is, points anywhere inside test-harness/generated-fixtures.
 *
 * Some tests redirect config.json to their own scratch folder while they run and restore it at the end. A test that
 * was interrupted, or is still running, leaves the redirected paths in it - and the packaged app would then keep its
 * temp files in a test's folder.
 */

const fs = require('fs');
const path = require('path');
const { FIXTURES_ROOT } = require('../test-harness/lib/fixtures-root');

/** The config.json fields whose path is FIXTURES_ROOT or inside it. Relative paths are resolved against
 *  `appDataDirectory`, as the app does. */
function fieldsPointingToTestFolder(config, appDataDirectory) {
  return Object.keys(config).filter((field) => {
    if (typeof config[field] !== 'string') { return false; }
    const relative = path.relative(FIXTURES_ROOT, path.resolve(appDataDirectory, config[field]));
    return relative.split(path.sep)[0] !== '..' && !path.isAbsolute(relative);
  });
}

module.exports = async function checkConfigBeforePack(context) {
  const configPath = path.join(context.packager.projectDir, 'appData', 'config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const fields = fieldsPointingToTestFolder(config, path.dirname(configPath));
  if (fields.length > 0) {
    throw new Error(
      `Build stopped: ${configPath} still points to a test's folder:\n` +
      fields.map((field) => `  ${field}: ${config[field]}`).join('\n') +
      '\nMake sure no test is running, restore the file (git checkout -- appData/config.json), then build again.'
    );
  }
  console.log('  • appData/config.json checked: no test folders in it');
};
