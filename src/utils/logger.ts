export class Logger {
    static log(message: string, ...optionalParams: any[]) {
        console.log(`[RetrospectivePlugin] ${message}`, ...optionalParams);
    }

    static error(message: string, ...optionalParams: any[]) {
        console.error(`[RetrospectivePlugin] ERROR: ${message}`, ...optionalParams);
    }

    static warn(message: string, ...optionalParams: any[]) {
        console.warn(`[RetrospectivePlugin] WARNING: ${message}`, ...optionalParams);
    }
}
