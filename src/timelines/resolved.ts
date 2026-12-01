import { tokyoDate } from '@shared/lib/helpers';
import {
    asNonEmpty,
    EmptyObject,
    ExactUnion,
    Mutable,
    NonEmptyArray,
    sum,
    throwError,
    typedKeys,
    typedValues,
} from '@shared/lib/util';
import { TIMELINE_HEIGHT } from '@timelines/index';
import {
    Arc,
    Callback,
    Chapter,
    EntityCallback,
    Episode,
    Icons,
    Range,
    Saga,
    Season,
    SocialLink,
    SubtimelinesMap,
    Timeline,
    TimelineData,
    TimelineSection,
    TimelineSectionItem,
    TimelineSectionLayout,
    Volume,
} from '@timelines/types';

type WidthResolver = (_isChapterWidthUnbound: boolean) => number;

type ResolvedTemplates = Readonly<{
    title: string;
    number: string;
    wikiLink: string;
}>;

export type ResolvedChapter = Omit<Chapter, 'title' | 'date'> &
    Readonly<{
        date: Temporal.PlainDate;
        width: WidthResolver;
        volume: number;
        extra: boolean;
    }> &
    ResolvedTemplates;

type ResolvedVolume = Omit<Volume, 'title' | 'cover' | 'chapters'> &
    Readonly<{
        cover: string | undefined;
        width: WidthResolver;
        extra: boolean;
    }> &
    ResolvedTemplates;

type ResolvedArc = Omit<Arc, 'chapters'> &
    Readonly<{
        width: WidthResolver;
        saga: number;
    }> &
    ResolvedTemplates;

type ResolvedSaga = Omit<Saga, 'chapters' | 'arcs'> &
    Readonly<{
        width: WidthResolver;
    }> &
    ResolvedTemplates;

export type ResolvedEpisode = Omit<
    Episode,
    'title' | 'cover' | 'chapters' | 'date'
> &
    Readonly<{
        date: Temporal.PlainDate;
        cover: string | undefined;
        width: WidthResolver;
        season: number;
    }> &
    ResolvedTemplates;

type ResolvedSeason = Omit<Season, 'cover' | 'chapters' | 'episodes'> &
    Readonly<{
        cover: string | undefined;
        width: WidthResolver;
    }> &
    ResolvedTemplates;

export type ResolvedTimelineEntity = Readonly<{
    season: ResolvedSeason;
    episode: ResolvedEpisode;
    saga: ResolvedSaga;
    arc: ResolvedArc;
    chapter: ResolvedChapter;
    volume: ResolvedVolume;
}>;

export type ResolvedTimelineData = Readonly<
    ExactUnion<
        | EmptyObject<'saga' | 'arc'>
        | { arcs: NonEmptyArray<ResolvedArc> }
        | {
              sagas: NonEmptyArray<ResolvedSaga>;
              arcs: NonEmptyArray<ResolvedArc>;
          }
    > & {
        title: string;
        chapters: NonEmptyArray<ResolvedChapter>;
        volumes: NonEmptyArray<ResolvedVolume>;
        episodes: readonly ResolvedEpisode[];
        seasons?: readonly ResolvedSeason[];
        wikiBase: string;
        icons: Icons;
        socialLinks: readonly SocialLink[];
    }
>;

export type ResolvedSectionItem<T extends TimelineSection> = Omit<
    TimelineSectionItem<T>,
    'titleProcessor' | 'numberProcessor' | 'wikiLink' | 'subTimeline'
> &
    Readonly<{
        subTimeline?: T extends keyof SubtimelinesMap ?
            ResolvedSectionItem<SubtimelinesMap[T]>
        :   never;
    }>;

type ResolveSectionItem<S extends keyof TimelineSectionLayout> = Readonly<
    S extends TimelineSection ? ResolvedSectionItem<S>
    : S extends 'timeline' ? { type: 'timeline'; height: number }
    : TimelineSectionLayout[S]
>;

type ResolvedTimelineSectionLayout = Readonly<{
    [S in keyof TimelineSectionLayout]: ResolveSectionItem<S>;
}>;

export type ResolvedTimeline = Readonly<{
    layout: ResolvedTimelineSectionLayout;
    data: ResolvedTimelineData;
    maxHeight: number;
    maxWidth: (
        _isChapterWidthUnbound: boolean,
        _shouldShowExtraChapters: boolean,
    ) => number;
}>;

const DEFAULT_VOLUME_WIDTH = 1000;
const DEFAULT_VOLUME_PAGES = 180;

const maybeCallback = <T>(
    fn: Callback<T> | T,
    n: number,
    isExtra = false,
): T => (typeof fn === 'function' ? (fn as Callback<T>)(n, isExtra) : fn);
const maybeEntityCallback = <T>(
    fn: EntityCallback<T> | T,
    n: number,
    title: string,
    isExtra = false,
): T =>
    typeof fn === 'function' ?
        (fn as EntityCallback<T>)(n, title, isExtra)
    :   fn;

const resolveTimelineData = (
    {
        title,
        volumes: rawVolumes,
        extraChapters: rawExtraChapters,
        sagas: rawSagas,
        arcs: rawArcs,
        seasons: rawSeasons,
        splitChapters,
        wikiBase,
        icons,
        socialLinks,
    }: TimelineData,
    {
        arc: arcTemplates,
        chapter: chapterTemplates,
        episode: episodeTemplates,
        saga: sagaTemplates,
        season: seasonTemplates,
        volume: volumeTemplates,
    }: ItemTemplates,
    // eslint-disable-next-line max-lines-per-function, max-statements
): ResolvedTimelineData => {
    const chapters: ResolvedChapter[] = [];
    const volumes: ResolvedVolume[] = [];
    const arcs: ResolvedArc[] = [];
    const sagas: ResolvedSaga[] = [];
    const seasons: ResolvedSeason[] = [];
    const episodes: ResolvedEpisode[] = [];

    let globalChapterIdx = 0;
    const mainChaptersTotal = sum(rawVolumes.map(vol => vol.chapters.length));

    const allRawVolumes: Volume[] = [
        ...rawVolumes,
        ...(rawExtraChapters ?? []),
    ];

    for (const [
        volumeIdx,
        { title: rawTitle, cover: rawCover, chapters: rawChapters },
    ] of allRawVolumes.entries()) {
        const isExtra = volumeIdx >= rawVolumes.length;
        const volumeNumber = volumeIdx + 1;
        const pagesInVolume = sum(rawChapters.map(ch => ch.pages));

        const volumeChapters: ResolvedChapter[] = [];
        for (const {
            title: rawTitle,
            date: rawDate,
            pages,
            cover,
        } of rawChapters) {
            // eslint-disable-next-line no-plusplus
            const chapterNumber = globalChapterIdx++ + 1;
            const localNumber =
                !isExtra ? chapterNumber : chapterNumber - mainChaptersTotal;
            const titleString = maybeCallback(rawTitle, localNumber, isExtra);
            const chapterWidthUnbound =
                pages * (DEFAULT_VOLUME_WIDTH / DEFAULT_VOLUME_PAGES) * 1.05;
            const chapterWidthBounded =
                pages * (DEFAULT_VOLUME_WIDTH / pagesInVolume);

            const title = chapterTemplates.titleProcessor(
                titleString,
                localNumber,
                isExtra,
            );
            volumeChapters.push({
                date: tokyoDate(rawDate),
                pages,
                cover,
                width: unboundChapterWidth =>
                    unboundChapterWidth ? chapterWidthUnbound : (
                        chapterWidthBounded
                    ),
                volume: volumeIdx,
                extra: isExtra,
                title,
                number: chapterTemplates.numberProcessor(
                    localNumber,
                    title,
                    isExtra,
                ),
                wikiLink: chapterTemplates.wikiLink(
                    title,
                    localNumber,
                    isExtra,
                ),
            });
        }
        chapters.push(...volumeChapters);

        const unboundVolumeWidth = sum(
            volumeChapters.map(ch => ch.width(true)),
        );
        const title =
            typeof rawTitle === 'number' ?
                (volumeChapters[rawTitle - 1]?.title ??
                throwError(`Chapter ${rawTitle - 1} not found`))
            : rawTitle !== undefined ?
                maybeCallback(rawTitle, volumeNumber, isExtra)
            :   volumeNumber.toString();
        // unprocessed `title` passed to `rawCover` and `wikiLink` - intentional
        volumes.push({
            cover: maybeEntityCallback(rawCover, volumeNumber, title, isExtra),
            width: unboundChapterWidth =>
                unboundChapterWidth ? unboundVolumeWidth : DEFAULT_VOLUME_WIDTH,
            extra: isExtra,
            title: volumeTemplates.titleProcessor(title, volumeNumber, isExtra),
            number: volumeTemplates.numberProcessor(
                volumeNumber,
                title,
                isExtra,
            ),
            wikiLink: volumeTemplates.wikiLink(title, volumeNumber, isExtra),
        });
    }

    const resolveArcs = (
        rawArcs: NonEmptyArray<Arc>,
        sagaNumber: number,
    ): ResolvedArc[] =>
        rawArcs.map(
            (
                { chapters: { from, to }, cover, title: rawTitle, offset },
                arcIdx,
            ) => {
                const arcNumber = arcIdx + 1;
                const title = arcTemplates.titleProcessor(rawTitle, arcNumber);
                return {
                    ...(cover !== undefined ? { cover, offset } : { cover }),
                    width: unboundChapterWidth =>
                        sum(
                            chapters
                                .slice(from - 1, to ?? mainChaptersTotal)
                                .map(ch => ch.width(unboundChapterWidth)),
                        ),
                    saga: sagaNumber,
                    title,
                    number: arcTemplates.numberProcessor(arcNumber, title),
                    wikiLink: arcTemplates.wikiLink(title, arcNumber),
                };
            },
        );

    if (rawSagas !== undefined) {
        for (const [sagaIdx, { arcs: rawArcs, title }] of rawSagas.entries()) {
            const sagaNumber = sagaIdx + 1;
            const sagaArcs = resolveArcs(rawArcs, sagaNumber);
            arcs.push(...sagaArcs);
            sagas.push({
                width: unboundChapterWidth =>
                    sum(sagaArcs.map(arc => arc.width(unboundChapterWidth))),
                title: sagaTemplates.titleProcessor(title, sagaNumber),
                number: sagaTemplates.numberProcessor(sagaNumber, title),
                wikiLink: sagaTemplates.wikiLink(title, sagaNumber),
            });
        }
    } else if (rawArcs !== undefined) {
        arcs.push(...resolveArcs(rawArcs, 0));
    }

    let globalEpisodeIdx = 0;

    const widthBasedOnPages = ({ from, to }: Range): WidthResolver => {
        const [start, end] = [from - 1, to ?? mainChaptersTotal];
        return unboundChapterWidth =>
            sum(
                chapters.slice(start, end).map(({ pages, width }, idx) => {
                    const chapterIdx = start + idx;
                    const pageWidth = width(unboundChapterWidth) / pages;
                    const split = splitChapters[chapterIdx + 1] ?? pages;
                    const rest = pages - split;
                    const pagesInSegment =
                        rest !== 0 && chapterIdx === start ? rest
                        : chapterIdx === end - 1 ? split
                        : pages;
                    return pagesInSegment * pageWidth;
                }),
            );
    };

    if (rawSeasons !== undefined && seasonTemplates !== undefined) {
        for (const [
            seasonIdx,
            {
                title: rawTitle,
                cover: rawCover,
                offset,
                chapters: chaptersRange,
                episodes: rawEpisodes,
            },
        ] of rawSeasons.entries()) {
            const seasonNumber = seasonIdx + 1;
            const number = seasonTemplates.numberProcessor(
                seasonNumber,
                rawTitle ?? seasonNumber.toString(),
            );
            const title =
                rawTitle !== undefined ?
                    seasonTemplates.titleProcessor(rawTitle, seasonNumber)
                :   `SEASON ${number}`;
            seasons.push({
                width: widthBasedOnPages(chaptersRange),
                ...(rawCover !== undefined ?
                    { cover: maybeCallback(rawCover, seasonNumber), offset }
                :   { cover: undefined }),
                title,
                number,
                wikiLink: seasonTemplates.wikiLink(title, seasonNumber),
            });

            if (rawEpisodes === undefined || episodeTemplates === undefined) {
                continue;
            }

            for (const {
                title: rawTitle,
                cover: rawCover,
                offset,
                chapters: chaptersRange,
                date: rawDate,
            } of rawEpisodes) {
                // eslint-disable-next-line no-plusplus
                const episodeNumber = globalEpisodeIdx++ + 1;
                const title =
                    typeof rawTitle === 'number' ?
                        (chapters[rawTitle - 1]?.title ??
                        throwError(`Chapter ${rawTitle - 1} not found`))
                    :   maybeCallback(rawTitle, episodeNumber);
                episodes.push({
                    date: tokyoDate(rawDate),
                    ...(rawCover !== undefined ?
                        {
                            cover: maybeCallback(rawCover, episodeNumber),
                            offset,
                        }
                    :   { cover: undefined }),
                    width: widthBasedOnPages(chaptersRange),
                    season: seasonNumber,
                    title: episodeTemplates.titleProcessor(
                        title,
                        episodeNumber,
                    ),
                    number: episodeTemplates.numberProcessor(
                        episodeNumber,
                        title,
                    ),
                    wikiLink: episodeTemplates.wikiLink(title, episodeNumber),
                });
            }
        }
    }

    return {
        title,
        chapters: asNonEmpty(chapters, 'chapters'),
        volumes: asNonEmpty(volumes, 'volumes'),
        ...((rawSagas !== undefined || rawArcs !== undefined) && {
            arcs: asNonEmpty(arcs, 'arcs'),
        }),
        ...(rawSagas !== undefined && { sagas: asNonEmpty(sagas, 'sagas') }),
        episodes,
        seasons,
        wikiBase,
        icons,
        socialLinks,
    };
};

type Templates = Readonly<{
    titleProcessor: (_title: string, _n: number, _isExtra?: boolean) => string;
    numberProcessor: (_n: number, _title: string, _isExtra?: boolean) => string;
    wikiLink: (_title: string, _n: number, _isExtra?: boolean) => string;
}>;

type ItemTemplates = Readonly<
    Partial<Record<'season' | 'episode', Templates>> &
        Record<Exclude<TimelineSection, 'season' | 'episode'>, Templates>
>;

const resolveTimelineSectionLayout = (
    rawLayout: TimelineSectionLayout,
): [ResolvedTimelineSectionLayout, ItemTemplates] => {
    const templates = {} as Mutable<ItemTemplates>;

    const resolveItem = <T extends TimelineSection>({
        type,
        fit,
        defaultCoverPosition,
        backgroundColor,
        scale,
        sidewaysText,
        blankfontSize,
        titleFontSize,
        titleProcessor,
        numberProcessor,
        height,
        sectionLink,
        wikiLink,
        focusable,
        subTimeline: _,
    }: TimelineSectionItem<T>): ResolvedSectionItem<T> => {
        templates[type] = {
            titleProcessor: (title, n, isExtra = false) =>
                (titleProcessor ?? ((title: string) => title))(
                    title,
                    n,
                    isExtra,
                ),
            numberProcessor: (n, title, isExtra = false) =>
                (numberProcessor ?? (number => number.toString()))(
                    n,
                    title,
                    isExtra,
                ),
            wikiLink: (title, n, isExtra = false) =>
                wikiLink(title, n, isExtra),
        };

        return {
            type,
            fit,
            defaultCoverPosition,
            backgroundColor,
            scale,
            sidewaysText,
            blankfontSize,
            titleFontSize,
            height,
            sectionLink,
            focusable,
        } as ResolvedSectionItem<T>;
    };

    const layout = {} as Mutable<ResolvedTimelineSectionLayout>;

    // TODO: introduce the odering for sections
    for (const type of typedKeys(rawLayout)) {
        if (type === 'timeline') {
            layout.timeline = {
                type,
                height: TIMELINE_HEIGHT,
            };
            continue;
        }

        const rawItem = rawLayout[type];
        if (rawItem === undefined) {
            continue;
        }

        const resolved: ResolvedSectionItem<TimelineSection> = {
            ...resolveItem(rawItem),
            ...(rawItem.subTimeline !== undefined && {
                subTimeline: resolveItem(rawItem.subTimeline),
            }),
        };

        Object.assign(layout, { [type]: resolved });
    }

    return [layout, templates];
};

export const resolveTimeline = ({
    layout: rawLayout,
    data: rawData,
}: Timeline): ResolvedTimeline => {
    const [layout, templates] = resolveTimelineSectionLayout(rawLayout);
    const data = resolveTimelineData(rawData, templates);

    const maxHeight =
        sum(
            typedValues(layout)
                .filter(sec => sec.type !== 'timeline')
                .map(sec => sec.height),
        ) + TIMELINE_HEIGHT;
    const maxWidth = (
        isChapterWidthUnbound: boolean,
        shouldShowExtraChapters = true,
    ) =>
        sum(
            (!shouldShowExtraChapters ?
                data.volumes.filter(vol => !vol.extra)
            :   data.volumes
            ).map(vol => vol.width(isChapterWidthUnbound)),
        );

    return { layout, data, maxHeight, maxWidth };
};

export default resolveTimeline;
