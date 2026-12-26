import { formatMatchUpdatedAt } from '@/lib/date';

export default function MatchUpdatedAt({ value }: { value?: string }) {
    const formatted = formatMatchUpdatedAt(value);
    return (
        <span className="text-xs font-medium text-slate-600 tabular-nums" aria-label="最終更新時刻">
            最終更新 {formatted ? <time dateTime={value}>{formatted}</time> : '不明'}
        </span>
    );
}
