import { useSearchParams } from 'react-router-dom';
import { ACCENT } from './accent';
import { DirectionB } from './DirectionB';
import { SignUp } from './SignUp';
import type { LoginV3Props } from './shared';

/**
 * The sign-in screen, and creating an account, are direction B: the shield held
 * in the middle with the form under it, in the one accent the brand has now.
 * The directions that were not chosen are in the git history, not here.
 *
 * useSearchParams, not window.location: reading the URL directly would not
 * re-render when the "create one" link moves to ?mode=signup.
 */
export function LoginV3(props: LoginV3Props) {
  const [params] = useSearchParams();
  if (params.get('mode') === 'signup') return <SignUp {...props} accent={ACCENT} />;
  return <DirectionB {...props} accent={ACCENT} />;
}

export type { LoginV3Props };
