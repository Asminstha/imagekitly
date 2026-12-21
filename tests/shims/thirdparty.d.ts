
/* Stand-in typings for third-party packages that cannot be installed in the offline build sandbox.
   They give real types to the hooks and event objects ImageKitly uses and `any` to everything else, so the
   project's OWN code is still checked strictly. The real build (npm run build) uses the real typings. */
declare module 'react' {
  export type ReactNode = any;
  export type ReactElement = any;
  export type Dispatch<A> = (v: A) => void;
  export type SetStateAction<S> = S | ((prev: S) => S);
  export interface RefObject<T> { current: T | null }
  export interface MutableRefObject<T> { current: T }
  export function useState<S>(init: S | (() => S)): [S, Dispatch<SetStateAction<S>>];
  export function useRef<T>(init: T): MutableRefObject<T>;
  export function useRef<T>(init: T | null): RefObject<T>;
  export function useRef<T = undefined>(): MutableRefObject<T | undefined>;
  export function useEffect(fn: () => void | (() => void), deps?: readonly unknown[]): void;
  export function useCallback<T extends (...a: any[]) => any>(fn: T, deps: readonly unknown[]): T;
  export function useMemo<T>(fn: () => T, deps: readonly unknown[]): T;
  export function useId(): string;
  export interface Context<T> { Provider: any; Consumer: any; __t?: T }
  export function createContext<T>(v: T): Context<T>;
  export function useContext<T>(c: Context<T>): T;
  export function createElement(type: any, props?: any, ...children: any[]): any;
  export function lazy<T>(f: () => Promise<{ default: T }>): T;
  export const Suspense: any;
  export const StrictMode: any;
  export interface ErrorInfo { componentStack: string }
  export class Component<P = {}, S = {}> {
    constructor(props: P);
    props: P & { children?: ReactNode };
    state: S;
    setState(s: Partial<S> | null): void;
    componentDidCatch?(e: Error, i: ErrorInfo): void;
    componentDidUpdate?(prev: P): void;
    render(): ReactNode;
  }
  export type ButtonHTMLAttributes<T> = { [k: string]: any; className?: string; disabled?: boolean; type?: 'button' | 'submit' | 'reset' };
  export type SelectHTMLAttributes<T> = { [k: string]: any; className?: string };
  export interface ChangeEvent<T> { target: T & { value: string; checked: boolean; files: FileList | null } }
  export interface SyntheticEvent<T = Element> { currentTarget: T; target: EventTarget; preventDefault(): void; stopPropagation(): void }
  export interface PointerEvent<T = Element> extends SyntheticEvent<T> { clientX: number; clientY: number; pointerId: number }
  export interface FormEvent<T = Element> extends SyntheticEvent<T> {}
  export interface KeyboardEvent<T = Element> extends SyntheticEvent<T> { key: string }
  export interface DragEvent<T = Element> extends SyntheticEvent<T> { dataTransfer: DataTransfer }
}
declare module 'react/jsx-runtime' {
  export namespace JSX {
    type Element = any;
    type H = (e: any) => void;
    interface IntrinsicElements { [k: string]: { [a: string]: any; onClick?: H; onChange?: H; onKeyDown?: H; onDrop?: H; onDragEnter?: H; onDragOver?: H; onDragLeave?: H; onPointerDown?: H; onPointerMove?: H; onPointerUp?: H; onPointerCancel?: H; onClose?: H; onInput?: H; onFocus?: H; onBlur?: H; onLoad?: H; onError?: H } }
    interface IntrinsicAttributes { key?: any }
    interface ElementChildrenAttribute { children: {} }
  }
  export const jsx: any; export const jsxs: any; export const Fragment: any;
}
declare module 'react-dom/client' { export function createRoot(el: Element): { render(n: any): void } }
declare module 'react-router-dom' {
  export const BrowserRouter: any; export const Routes: any; export const Route: any; export const Link: any; export const NavLink: (p: { [k: string]: any; className?: string | ((s: { isActive: boolean }) => string) }) => any; export const Navigate: any;
  export function useLocation(): { pathname: string };
  export function useNavigate(): (to: string) => void;
  export function useParams(): Record<string, string | undefined>;
}
declare module 'framer-motion' {
  export const motion: any; export const AnimatePresence: any; export const MotionConfig: any;
}
declare module 'lucide-react' {
  export const AlertTriangle: (props: any) => any;
  export const ArrowRight: (props: any) => any;
  export const BadgeCheck: (props: any) => any;
  export const Ban: (props: any) => any;
  export const ArrowUp: (props: any) => any;
  export const MessageCircle: (props: any) => any;
  export const Send: (props: any) => any;
  export const Check: (props: any) => any;
  export const ChevronDown: (props: any) => any;
  export const CircleHelp: (props: any) => any;
  export const Contrast: (props: any) => any;
  export const Cpu: (props: any) => any;
  export const Crop: (props: any) => any;
  export const Download: (props: any) => any;
  export const Eye: (props: any) => any;
  export const FileArchive: (props: any) => any;
  export const FileImage: (props: any) => any;
  export const FlipHorizontal2: (props: any) => any;
  export const FlipVertical2: (props: any) => any;
  export const Gauge: (props: any) => any;
  export const Globe: (props: any) => any;
  export const Image: (props: any) => any;
  export const Info: (props: any) => any;
  export const Layers: (props: any) => any;
  export const Link2: (props: any) => any;
  export const Link2Off: (props: any) => any;
  export const ListChecks: (props: any) => any;
  export const Loader2: (props: any) => any;
  export const Lock: (props: any) => any;
  export const Mail: (props: any) => any;
  export const Maximize2: (props: any) => any;
  export const Menu: (props: any) => any;
  export const Minimize2: (props: any) => any;
  export const Minus: (props: any) => any;
  export const Monitor: (props: any) => any;
  export const Moon: (props: any) => any;
  export const Palette: (props: any) => any;
  export const Play: (props: any) => any;
  export const Plus: (props: any) => any;
  export const Redo2: (props: any) => any;
  export const RefreshCw: (props: any) => any;
  export const RotateCcw: (props: any) => any;
  export const RotateCw: (props: any) => any;
  export const Scaling: (props: any) => any;
  export const Search: (props: any) => any;
  export const Settings2: (props: any) => any;
  export const ShieldCheck: (props: any) => any;
  export const SlidersHorizontal: (props: any) => any;
  export const Sparkles: (props: any) => any;
  export const Square: (props: any) => any;
  export const Sun: (props: any) => any;
  export const Trash2: (props: any) => any;
  export const Undo2: (props: any) => any;
  export const Upload: (props: any) => any;
  export const X: (props: any) => any;
  export const Zap: (props: any) => any;
  export const ZoomIn: (props: any) => any;
  export const ZoomOut: (props: any) => any;
  export const CloudOff: (props: any) => any;
}

interface ImportMetaEnv { readonly VITE_SITE_URL?: string; readonly VITE_CONTACT_EMAIL?: string }
interface ImportMeta { readonly env: ImportMetaEnv }

declare module '*.css' { const c: string; export default c }
