import { Pipeline } from "../core/types";

/**
 * Adapt a {@link Pipeline} instance into a plain async function.
 *
 * This helper returns a callable that forwards its arguments to
 * `pipeline.run(input, meta)` and resolves with the resulting output.
 * It is convenient when you want to pass a pipeline around as a simple
 * function (e.g., into higher‑order utilities) while preserving types.
 *
 * @template I Input type the pipeline accepts.
 * @template O Output type the pipeline produces.
 * @template M Metadata shape available to middlewares/plugins.
 * @param pipeline The pipeline to adapt.
 * @returns A function `(input, meta?) => Promise<O>` that delegates to `pipeline.run`.
 */
export function asFunction<I, O, M extends Record<string, unknown>>(
    pipeline: Pipeline<I, O, M>
): (input: I, meta?: Partial<M>) => Promise<O> {
    return (input: I, meta?: Partial<M>) => pipeline.run(input, meta);
}
