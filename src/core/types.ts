export type ContextMeta = Record<string, unknown>;
export type ContextBag = Record<string, unknown>;

export interface PipelineContext<
    I = unknown,
    O = unknown,
    M extends ContextMeta = ContextMeta
> {
    /** Input passed to the pipeline by the caller */
    input: I;

    /** Output produced by the pipeline */
    output: O;

    /** Metadata for the middleware/plugins*/
    meta: M;

    /** Unique identifier for this run (e.g. for logs/traces) */
    id: string;

    /** Arbitrary bag for middlewares to attach stuffs */
    bag: ContextBag;
}

export type NextFn = () => Promise<void>;

export type Middleware<I = unknown, O = unknown, M extends ContextMeta = ContextMeta> = (
    ctx: PipelineContext<I, O, M>,
    next: NextFn
) => Promise<void>;

export interface Plugin<I = unknown, O = unknown, M extends ContextMeta = ContextMeta> {
    name: string;

    onInit?(pipelineName: string): void | Promise<void>;

    onBeforeRun?(ctx: PipelineContext<I, O, M>): void | Promise<void>;

    onAfterRun?(ctx: PipelineContext<I, O, M>): void | Promise<void>;

    onBeforeStep?(ctx: PipelineContext<I, O, M>,
                  index: number,
                  mw: Middleware<I, O, M>): void | Promise<void>;

    onAfterStep?(ctx: PipelineContext<I, O, M>,
                 index: number,
                 mw: Middleware<I, O, M>): void | Promise<void>;

    onError?(ctx: PipelineContext<I, O, M>, error: unknown): void | Promise<void>;
}

export interface Pipeline<I = unknown, O = unknown, M extends ContextMeta = ContextMeta> {
    readonly name:
}