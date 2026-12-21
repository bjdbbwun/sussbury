import { DirectionA } from './DirectionA';
import { DirectionB } from './DirectionB';
import { DirectionC } from './DirectionC';
import type { LoginV3Props } from './shared';

/**
 * The three directions, chosen with ?dir=a|b|c. A is the default so the route
 * behaves like a normal sign-in screen when nothing is asked for.
 */
export function LoginV3(props: LoginV3Props) {
  const dir = new URLSearchParams(window.location.search).get('dir');
  if (dir === 'b') return <DirectionB {...props} />;
  if (dir === 'c') return <DirectionC {...props} />;
  return <DirectionA {...props} />;
}

export type { LoginV3Props };
