import { createContext, useContext, useEffect } from 'react';
export const FeedbackContext = createContext(null);
export function useFeedback() {
    const c = useContext(FeedbackContext);
    if (!c)
        throw new Error('FeedbackProvider missing');
    return c;
}
/** Declare what this screen is about (a record on it), for as long as it is shown. */
export function useFeedbackAbout(about) {
    const { setAbout } = useFeedback();
    const type = about?.type ?? null;
    const id = about?.id ?? null;
    const label = about?.label ?? null;
    useEffect(() => {
        setAbout(type !== null && id !== null && label !== null ? { type, id, label } : null);
        return () => setAbout(null);
    }, [type, id, label, setAbout]);
}
