// Local harness: point the fragment's absolute URLs at the Eleventy dev server.
// legacyHeaderFragment: the header_legacy branch of header.njk (a same-look port's own header).
module.exports = {
  siteHeaderOrigin: process.env.SITE_HEADER_ORIGIN || null,
  legacyHeaderFragment: require('../../lib/legacy-header-fragment'),
};
