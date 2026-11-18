// Lets plain action functions navigate after saving (the app shell registers the router).
type Push = (href: string) => void;

let push: Push | null = null;

export function registerNavigator(fn: Push) {
  push = fn;
}

/** Card pages use a query string so the site can be exported as static files. */
export function cardHref(id: number, flag?: string) {
  return `/cards/view?id=${id}${flag ? `&${flag}=1` : ""}`;
}

export function navigate(href: string) {
  if (push) push(href);
  else window.location.assign(href);
}
