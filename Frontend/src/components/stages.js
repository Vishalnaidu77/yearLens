import { Files, Lightbulb, MessageSquareText, Route, BookOpenText } from 'lucide-react';

export const STAGES = [
  { id: 'ingest', label: 'Bring Your Year', icon: Files },
  { id: 'insights', label: 'Insights', icon: Lightbulb },
  { id: 'chat', label: 'Ask & Challenge', icon: MessageSquareText },
  { id: 'plan', label: 'Year-Ahead Plan', icon: Route },
  { id: 'story', label: 'Shareable Story', icon: BookOpenText },
];
