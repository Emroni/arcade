import { usePathname } from 'next/navigation';

export function compose(...rest: any[]) {
    return (x: any) => rest.reduceRight((y, f) => f(y), x);
}

export function withPathname(WrappedComponent: any) {
    return function PathnameWrappedComponent(props: any) {
        const pathname = usePathname();
        return <WrappedComponent {...props} pathname={pathname} />;
    };
}
