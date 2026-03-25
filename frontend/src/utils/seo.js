/**
 * utils/seo.js
 * Production-level dynamic document metadata management
 */

const seo = {
  updateMeta: (page, data = {}) => {
    const siteName = 'F1 Championship';
    let title = siteName;
    let description = 'Professional Formula 1 Intelligence & History Platform.';

    switch (page) {
      case 'landing':
        title = `${siteName} | Home`;
        break;
      case 'overview':
        title = `${data.season} Season Overview | ${siteName}`;
        break;
      case 'drivers':
        title = `${data.season} Drivers | ${siteName}`;
        break;
      case 'teams':
        title = `${data.season} Teams | ${siteName}`;
        break;
      case 'driver-detail':
        title = `${data.name} Driver Profile | ${siteName}`;
        description = `View career stats and performance analytics for ${data.name}.`;
        break;
      case 'team-detail':
        title = `${data.name} Team Profile | ${siteName}`;
        break;
      case 'live':
        title = `Live Race Center | ${siteName}`;
        break;
      case 'hof':
        title = `Hall of Fame | ${siteName}`;
        break;
      case 'advanced':
        title = `Analytics Lab | ${siteName}`;
        break;
      default:
        title = siteName;
    }

    document.title = title;
    
    // Update Meta Description
    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.name = 'description';
      document.head.appendChild(metaDesc);
    }
    metaDesc.content = description;
  }
};

export default seo;
