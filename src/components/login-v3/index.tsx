import { useSearchParams } from 'react-router-dom';
import { accentFrom } from './accent';
import { DirectionB } from './DirectionB';
import { SignUp } from './SignUp';
import type { LoginV3Props } from './shared';

/**
 * The sign-in screen, and creating an account, are direction B: the shield held
 * in the middle with the form under it. DirectionA and DirectionC stay in the
 * tree as the record of the two directions that were not chosen; they are no
 * longer reachable from the route.
 *
 * useSearchParams, not window.location: reading the URL directly would not
 * re-render when the "create one" link moves to ?mode=signup.
 */
export function LoginV3(props: LoginV3Props) {
  const [params] = useSearchParams();
  // ?accent=platinum|violet|copper draws the same screen in another accent.
  const accent = accentFrom(window.location.search);
  if (params.get('mode') === 'signup') return <SignUp {...props} accent={accent} />;
  return <DirectionB {...props} accent={accent} />;
}

export type { LoginV3Props };
