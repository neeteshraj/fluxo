import {AsyncLocalStorage} from "async_hooks";
import {PipelineContext, ContextMeta} from "./types";

type AnyContext = PipelineContext<unknown, unknown, ContextMeta>;

const storage = new AsyncLocalStorage<AnyContext>();

/**
 * Run an async function within the provided pipeline context using AsyncLocalStorage.
 *
 * This makes the context retrievable later via {@link getCurrentContext} from anywhere
 * in the same asynchronous call chain (e.g., deep inside utilities or plugins).
 *
 * @template T The return type of the asynchronous function.
 * @param ctx The pipeline context to bind to the current async execution.
 * @param fn The asynchronous function to execute within the bound context.
 * @returns A promise that resolves to the result of `fn`.
 */
export function runWithContext<T>(
    ctx: AnyContext,
    fn: () => Promise<T>
): Promise<T> {
    return storage.run(ctx, fn);
}

/**
 * Get the current pipeline context for the ongoing asynchronous execution, if any.
 *
 * This relies on `AsyncLocalStorage` and returns `undefined` if called outside a
 * {@link runWithContext} execution scope.
 *
 * @template I Input type the pipeline accepts.
 * @template O Output type the pipeline produces.
 * @template M Metadata shape available to middlewares/plugins.
 * @returns The current typed `PipelineContext` or `undefined` when no context is bound.
 */
export function getCurrentContext<I = unknown, O = unknown, M extends ContextMeta = ContextMeta>():
    | PipelineContext<I, O, M>
    | undefined {
    return storage.getStore() as PipelineContext<I, O, M> | undefined;
}
