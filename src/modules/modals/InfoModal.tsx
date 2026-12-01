import CSS from 'csstype';
import React from 'react';
import styled from 'styled-components';

import { MOBILE_BREAKPOINT } from '@shared/config';
import { useSettings } from '@shared/contexts/SettingsContext';
import { useTimeline } from '@shared/contexts/TimelineContext';
import { Link, Modal } from '@shared/ui';
import { ResolvedTimelineData } from '@timelines/resolved';

type BoxProps = Readonly<{
    $direction?: 'row' | 'column';
    $wrap?: boolean;
    $align?: CSS.Property.JustifyContent;
}>;

const Box = styled.div<BoxProps>`
    display: flex;
    flex-direction: ${({ $direction = 'row' }) => $direction};
    flex-wrap: ${({ $wrap = false }) => ($wrap ? 'wrap' : 'nowrap')};
    gap: 1ch;
    align-items: ${({ $align = 'center' }) => $align};
    justify-content: center;
    width: 90vw;
    max-width: 90vw;
    padding: 0.8rem 3.8rem;
    white-space: pre-line;
    font-size: 1.5rem;

    & a {
        text-decoration: underline dotted;
        text-underline-offset: 0.2rem;
        text-decoration-thickness: 0.06rem;
    }

    & kbd:has(kbd) {
        margin: 0.4rem;
    }

    & kbd:not(:has(kbd)) {
        background-color: rgba(0, 0, 0, 0.5);
        border: 0.06rem solid rgba(255, 255, 255, 0.5);
        border-radius: 0.2rem;
        box-shadow: 0 0.06rem 0 rgba(255, 255, 255, 0.5);
        padding: 0.04rem 0.24rem;
        font-size: 0.8em;
        line-height: 1;
    }

    @media (max-width: ${MOBILE_BREAKPOINT}px) {
        padding: 0.4rem 1rem;
        font-size: 1rem;

        & a {
            text-underline-offset: 0.12rem;
            text-decoration-thickness: 0.05rem;

            & kbd:not(:has(kbd)) {
                border-width: 0.05rem;
                box-shadow: 0 0.05rem 0 rgba(255, 255, 255, 0.5);
            }
        }
    }
`;

const ListContainer = styled.ul`
    margin: 0;
    padding-left: 1.5em;
`;

type InlineLinkGroupProps = Readonly<{
    $gap?: boolean;
}>;

const InlineLinkGroup = styled.span<InlineLinkGroupProps>`
    display: flex;
    gap: ${({ $gap = false }) => ($gap ? '0 1ch' : '0')};
    flex-wrap: wrap;
`;

type Keys = Readonly<{
    keys: readonly string[];
}>;

const KeyboardShortcut: React.FC<Keys> = ({ keys }) => (
    <kbd>
        {keys.map((key, idx) => (
            <React.Fragment key={key}>
                <kbd>{key}</kbd>
                {idx < keys.length - 1 && ' + '}
            </React.Fragment>
        ))}
    </kbd>
);

const SpoilerWarning = styled.div`
    text-align: center;
    color: red;
    line-height: 1;
`;

const infoModalContent = ({
    title,
    wikiBase,
    socialLinks,
}: ResolvedTimelineData) => (
    <Box $direction='column'>
        <Box $align='flex-start'>
            <Box $wrap>
                Made with ❤️ by
                <Link href='https://github.com/zohnannor'>zohnannor</Link>
                <InlineLinkGroup>
                    (
                    <Link href='https://reddit.com/u/zohnannor'>
                        u/zohnannor
                    </Link>
                    )
                </InlineLinkGroup>
                and
                <Link href='https://github.com/swbuwk'>swbuwk</Link>
            </Box>
        </Box>
        <SpoilerWarning>
            <h1>SPOILER WARNING</h1>
            This site contains spoilers for the {title} manga and anime. I would
            suggest leaving the page if you are interested in the story.
        </SpoilerWarning>

        <Box $direction='column'>
            <h2>Site info and features:</h2>
            <ListContainer>
                <li>
                    <InlineLinkGroup $gap>
                        Click any image (season, episode, arc, chapter, volume)
                        to go to the corresponding
                        <Link href={wikiBase}>wiki</Link>
                        page
                    </InlineLinkGroup>
                </li>
                <li>Show/hide season/episode/arc/volume titles</li>
                <li>
                    Hover over chapter images for previews (desktop only ☹️)
                </li>
                <li>
                    Use the scrollbar at the bottom of the page for faster
                    navigation (desktop only ☹️)
                </li>
                <li>
                    Save the page as a huge PNG file (warning: it&apos;s about
                    50 MB in size). Might not work properly in some browsers,
                    try Chrome if you have any issues
                </li>
                <li>
                    Seasons and volumes without images are not officially
                    confirmed and may be incorrect. Not every manga has chapter
                    sketches (and even ones that do, don&apos;t have them for
                    every chapter), so some are just numbers
                </li>
                <li>
                    Chapter release dates in the timeline are displayed in your
                    local timezone
                </li>
                <li>
                    Press
                    <KeyboardShortcut keys={['Ctrl', 'C']} />
                    to toggle cross-lines (desktop only ☹️). Press
                    <KeyboardShortcut keys={['Ctrl', 'V']} />
                    to hide the UI elements (desktop only ☹️)
                </li>
                <li>
                    The button below the info button toggles unbound chapter
                    width (volume width would not be constant but instead depend
                    on the number of pages in the chapters)
                </li>
                <li>
                    Use chapter calendar to quickly navigate to a chapter if you
                    know the date of its release, by clicking on a day. Or,
                    click on a day in the timeline to open a calendar and
                    navigate to the chapter date
                </li>
                <li>
                    If the title&apos;s adaptation closely follows the source,
                    widths are accurate down to the chapter page
                </li>
                <li>
                    I will personally update this site whenever new chapter
                    releases. There can be a slight delay if I&apos;m busy, but
                    also your browser might use cached version of the page. On
                    desktop browsers, you can press
                    <KeyboardShortcut keys={['Ctrl', 'R']} />
                    to refresh
                </li>
            </ListContainer>
        </Box>

        <Box>
            This is a non-profit, unofficial fan site. We are not affiliated
            with any publishers or the authors of {title}. All images are
            copyrighted by their respective owners and are used for illustration
            purposes only. We do not own any artwork, characters, or
            intellectual property on this site.
        </Box>

        {socialLinks.length > 0 && (
            <Box $direction='column'>
                <h3>Official Links:</h3>
                {socialLinks.map(({ name, url }) => (
                    <Link key={name} href={url}>
                        {name}
                    </Link>
                ))}
            </Box>
        )}
    </Box>
);

const InfoBoxContainer = styled.div`
    height: 80svh;
`;

export const InfoModal: React.FC = () => {
    const { infoBoxOpen, setInfoBoxOpen } = useSettings();
    const { data } = useTimeline();

    return (
        <Modal
            isOpen={infoBoxOpen}
            onClose={() => setInfoBoxOpen(false)}
            title='About this site'
            $bgColor='rgba(0, 0, 0, 0.85)'
        >
            <InfoBoxContainer>{infoModalContent(data)}</InfoBoxContainer>
        </Modal>
    );
};
