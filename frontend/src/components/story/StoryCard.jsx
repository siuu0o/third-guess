import { Link } from 'react-router-dom';
import { BookOpen, Heart } from 'lucide-react';
import { categoryLabels, difficultyLabels } from './storyLabels.js';

export default function StoryCard({ story }) {
  return <article className="story-card">
    <div className="story-card-top">
      <span className="story-type">{story.type === 'OFFICIAL' ? 'OFFICIAL CASE' : 'COMMUNITY CASE'}</span>
      <span className={`difficulty difficulty-${story.difficulty.toLowerCase()}`}>{difficultyLabels[story.difficulty]}</span>
    </div>
    <div className="story-icon"><BookOpen size={28} aria-hidden="true" /></div>
    <p className="story-category">{categoryLabels[story.category]}</p>
    <h2><Link to={`/stories/${story.id}`}>{story.title}</Link></h2>
    <p className="story-byline">{story.author}</p>
    <div className="story-meta"><span>플레이 {story.playCount}</span><span>클리어율 {story.clearRate === null ? '—' : `${story.clearRate}%`}</span><span className={story.liked ? 'liked-meta' : undefined}><Heart size={13} aria-hidden="true" fill={story.liked ? 'currentColor' : 'none'} /> {story.likeCount}<span className="sr-only">{story.liked ? ' (내가 좋아요 누름)' : ''}</span></span></div>
  </article>;
}
