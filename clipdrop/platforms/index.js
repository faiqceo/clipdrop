const mk = require('./ytdlp');
const P = (name, desc, color, mark, re, ids) => mk({ name, desc, color, mark }, re, ids);
module.exports = {
  tiktok: require('./tiktok'),
  youtube: P('YouTube', 'Videos and audio, including Shorts', '#ff4e45', 'Yt', /(^|\.)(youtube\.com|youtu\.be)$/),
  instagram: P('Instagram', 'Reels, posts and videos', '#e1306c', 'Ig', /(^|\.)instagram\.com$/),
  snapchat: P('Snapchat', 'Spotlight and public stories', '#fffc00', 'Sc', /(^|\.)snapchat\.com$/, ['video']),
  facebook: P('Facebook', 'Public videos and reels', '#1877f2', 'Fb', /(^|\.)(facebook\.com|fb\.watch)$/),
  twitter: P('X (Twitter)', 'Videos and GIFs from posts', '#e7e9ea', 'X', /(^|\.)(twitter\.com|x\.com)$/),
  pinterest: P('Pinterest', 'Video pins', '#e60023', 'Pi', /(^|\.)(pinterest\.(?:com|[a-z]{2,3}(?:\.[a-z]{2})?)|pin\.it)$/, ['video']),
  reddit: P('Reddit', 'Videos from posts', '#ff6a33', 'Re', /(^|\.)(reddit\.com|redd\.it)$/, ['video'])
};
