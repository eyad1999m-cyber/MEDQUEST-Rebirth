import { Component, Suspense, lazy, type ComponentType, type ReactNode } from "react";
import { importWithRetry, outdated, retryable } from "./lazyRetry";
import { Empty } from "./ui";
import { tr } from "./i18n";

/**
 * A lazily loaded feature whose download can be retried after a failure.
 * pick selects the component from the module, also after a cache-busted retry.
 */
export function lazyFeature<M, T extends ComponentType<any>>(
  load: () => Promise<M>,
  pick: (module: M) => T,
) {
  return retryable(() =>
    lazy(() => importWithRetry(load).catch(async (error): Promise<M> => {
      if (!await outdated()) throw error;
      location.reload();
      return new Promise(() => {}); // the loading look stays until the new version opens
    }).then((module) => ({ default: pick(module) }))),
  );
}
/** What the boundary needs from a feature: a way to start a fresh download. */
export type LazyFeature = { reset(): void };

/** Error panel with Retry and Reload, shared by every lazy feature. */
export function LoadFailure({ label, retry }: { label: string; retry: () => void }) {
  return (
    <article className="placeholder" role="alert">
      <h2>{label} could not load</h2>
      <Empty>
        {tr("Check your connection and try again. If MEDQUEST was just updated, reload the page.")}
      </Empty>
      <div className="row lazy-actions">
        <button className="action" onClick={retry}>
          {tr("Retry")}
        </button>
        <button className="lazy-reload" onClick={() => location.reload()}>
          {tr("Reload page")}
        </button>
      </div>
    </article>
  );
}

type Props = {
  /** Feature name shown in the error message, e.g. "Desk Rush". */
  label: string;
  feature: LazyFeature;
  /** Renders the feature; called again after each retry. */
  render: () => ReactNode;
  fallback?: ReactNode;
  /** Optional replacement for the default error panel. */
  failure?: (retry: () => void) => ReactNode;
};
type State = { error: boolean; attempt: number };

/**
 * Contains loading failures and render errors of one lazy feature, so the rest
 * of the app keeps working, and offers Retry (fresh download) or a full reload
 * (needed when a new deployment replaced the chunk files).
 */
export class LazyBoundary extends Component<Props, State> {
  state: State = { error: false, attempt: 0 };
  static getDerivedStateFromError(): Partial<State> {
    return { error: true };
  }
  componentDidCatch(error: unknown) {
    console.error(`${this.props.label} failed to load`, error);
  }
  retry = () => {
    this.props.feature.reset();
    this.setState(({ attempt }) => ({ error: false, attempt: attempt + 1 }));
  };
  render() {
    const { label, render, fallback = null, failure } = this.props;
    if (this.state.error)
      return failure ? (
        failure(this.retry)
      ) : (
        <LoadFailure label={label} retry={this.retry} />
      );
    return (
      <Suspense key={this.state.attempt} fallback={fallback}>
        {render()}
      </Suspense>
    );
  }
}
