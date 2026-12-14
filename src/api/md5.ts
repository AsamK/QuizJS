/*
 * Slightly modified version of this implementation:
 * https://stackoverflow.com/questions/14733374/how-to-generate-md5-file-hash-on-javascript#33486055
 *
 * A JavaScript implementation of the RSA Data Security, Inc. MD5 Message
 * Digest Algorithm, as defined in RFC 1321.
 * Version 2.2 Copyright (C) Paul Johnston 1999 - 2009
 * Other contributors: Greg Holt, Andrew Kepert, Ydnar, Lostinet
 * Distributed under the BSD License
 * See http://pajhome.org.uk/crypt/md5 for more info.
 */
/* oxlint-disable no-bitwise */
/* oxlint-disable @typescript-eslint/no-unused-expressions */
/* oxlint-disable unicorn/prefer-code-point, unicorn/new-for-builtins -- operates on UTF-16 code units */

export function MD5(d: string): string {
    const result = M(V(Y(X(d), 8 * d.length)));
    return result.toLowerCase();
}

function M(d: string): string {
    let _;
    const m = '0123456789ABCDEF';
    let f = '';
    for (let r = 0; r < d.length; r++) {
        _ = d.charCodeAt(r);
        f += m.charAt((_ >>> 4) & 15) + m.charAt(15 & _);
    }
    return f;
}

function X(d: string): number[] {
    const _ = Array<number>(d.length >> 2);
    for (let m = 0; m < _.length; m++) {
        _[m] = 0;
    }
    for (let m = 0; m < 8 * d.length; m += 8) {
        _[m >> 5] |= (255 & d.charCodeAt(m / 8)) << (m % 32);
    }
    return _;
}

function V(d: number[]): string {
    let _ = '';
    for (let m = 0; m < 32 * d.length; m += 8) {
        _ += String.fromCharCode((d[m >> 5] >>> (m % 32)) & 255);
    }
    return _;
}

function Y(d: number[], _: number): [number, number, number, number] {
    ((d[_ >> 5] |= 128 << (_ % 32)), (d[14 + (((_ + 64) >>> 9) << 4)] = _));
    let m = 1_732_584_193;
    let f = -271_733_879;
    let r = -1_732_584_194;
    let i = 271_733_878;
    for (let n = 0; n < d.length; n += 16) {
        const h = m;
        const t = f;
        const g = r;
        const e = i;
        ((f = md5_ii(
            (f = md5_ii(
                (f = md5_ii(
                    (f = md5_ii(
                        (f = md5_hh(
                            (f = md5_hh(
                                (f = md5_hh(
                                    (f = md5_hh(
                                        (f = md5_gg(
                                            (f = md5_gg(
                                                (f = md5_gg(
                                                    (f = md5_gg(
                                                        (f = md5_ff(
                                                            (f = md5_ff(
                                                                (f = md5_ff(
                                                                    (f = md5_ff(
                                                                        f,
                                                                        (r = md5_ff(
                                                                            r,
                                                                            (i = md5_ff(
                                                                                i,
                                                                                (m = md5_ff(
                                                                                    m,
                                                                                    f,
                                                                                    r,
                                                                                    i,
                                                                                    d[n + 0],
                                                                                    7,
                                                                                    -680_876_936,
                                                                                )),
                                                                                f,
                                                                                r,
                                                                                d[n + 1],
                                                                                12,
                                                                                -389_564_586,
                                                                            )),
                                                                            m,
                                                                            f,
                                                                            d[n + 2],
                                                                            17,
                                                                            606_105_819,
                                                                        )),
                                                                        i,
                                                                        m,
                                                                        d[n + 3],
                                                                        22,
                                                                        -1_044_525_330,
                                                                    )),
                                                                    (r = md5_ff(
                                                                        r,
                                                                        (i = md5_ff(
                                                                            i,
                                                                            (m = md5_ff(
                                                                                m,
                                                                                f,
                                                                                r,
                                                                                i,
                                                                                d[n + 4],
                                                                                7,
                                                                                -176_418_897,
                                                                            )),
                                                                            f,
                                                                            r,
                                                                            d[n + 5],
                                                                            12,
                                                                            1_200_080_426,
                                                                        )),
                                                                        m,
                                                                        f,
                                                                        d[n + 6],
                                                                        17,
                                                                        -1_473_231_341,
                                                                    )),
                                                                    i,
                                                                    m,
                                                                    d[n + 7],
                                                                    22,
                                                                    -45_705_983,
                                                                )),
                                                                (r = md5_ff(
                                                                    r,
                                                                    (i = md5_ff(
                                                                        i,
                                                                        (m = md5_ff(
                                                                            m,
                                                                            f,
                                                                            r,
                                                                            i,
                                                                            d[n + 8],
                                                                            7,
                                                                            1_770_035_416,
                                                                        )),
                                                                        f,
                                                                        r,
                                                                        d[n + 9],
                                                                        12,
                                                                        -1_958_414_417,
                                                                    )),
                                                                    m,
                                                                    f,
                                                                    d[n + 10],
                                                                    17,
                                                                    -42_063,
                                                                )),
                                                                i,
                                                                m,
                                                                d[n + 11],
                                                                22,
                                                                -1_990_404_162,
                                                            )),
                                                            (r = md5_ff(
                                                                r,
                                                                (i = md5_ff(
                                                                    i,
                                                                    (m = md5_ff(
                                                                        m,
                                                                        f,
                                                                        r,
                                                                        i,
                                                                        d[n + 12],
                                                                        7,
                                                                        1_804_603_682,
                                                                    )),
                                                                    f,
                                                                    r,
                                                                    d[n + 13],
                                                                    12,
                                                                    -40_341_101,
                                                                )),
                                                                m,
                                                                f,
                                                                d[n + 14],
                                                                17,
                                                                -1_502_002_290,
                                                            )),
                                                            i,
                                                            m,
                                                            d[n + 15],
                                                            22,
                                                            1_236_535_329,
                                                        )),
                                                        (r = md5_gg(
                                                            r,
                                                            (i = md5_gg(
                                                                i,
                                                                (m = md5_gg(
                                                                    m,
                                                                    f,
                                                                    r,
                                                                    i,
                                                                    d[n + 1],
                                                                    5,
                                                                    -165_796_510,
                                                                )),
                                                                f,
                                                                r,
                                                                d[n + 6],
                                                                9,
                                                                -1_069_501_632,
                                                            )),
                                                            m,
                                                            f,
                                                            d[n + 11],
                                                            14,
                                                            643_717_713,
                                                        )),
                                                        i,
                                                        m,
                                                        d[n + 0],
                                                        20,
                                                        -373_897_302,
                                                    )),
                                                    (r = md5_gg(
                                                        r,
                                                        (i = md5_gg(
                                                            i,
                                                            (m = md5_gg(
                                                                m,
                                                                f,
                                                                r,
                                                                i,
                                                                d[n + 5],
                                                                5,
                                                                -701_558_691,
                                                            )),
                                                            f,
                                                            r,
                                                            d[n + 10],
                                                            9,
                                                            38_016_083,
                                                        )),
                                                        m,
                                                        f,
                                                        d[n + 15],
                                                        14,
                                                        -660_478_335,
                                                    )),
                                                    i,
                                                    m,
                                                    d[n + 4],
                                                    20,
                                                    -405_537_848,
                                                )),
                                                (r = md5_gg(
                                                    r,
                                                    (i = md5_gg(
                                                        i,
                                                        (m = md5_gg(
                                                            m,
                                                            f,
                                                            r,
                                                            i,
                                                            d[n + 9],
                                                            5,
                                                            568_446_438,
                                                        )),
                                                        f,
                                                        r,
                                                        d[n + 14],
                                                        9,
                                                        -1_019_803_690,
                                                    )),
                                                    m,
                                                    f,
                                                    d[n + 3],
                                                    14,
                                                    -187_363_961,
                                                )),
                                                i,
                                                m,
                                                d[n + 8],
                                                20,
                                                1_163_531_501,
                                            )),
                                            (r = md5_gg(
                                                r,
                                                (i = md5_gg(
                                                    i,
                                                    (m = md5_gg(
                                                        m,
                                                        f,
                                                        r,
                                                        i,
                                                        d[n + 13],
                                                        5,
                                                        -1_444_681_467,
                                                    )),
                                                    f,
                                                    r,
                                                    d[n + 2],
                                                    9,
                                                    -51_403_784,
                                                )),
                                                m,
                                                f,
                                                d[n + 7],
                                                14,
                                                1_735_328_473,
                                            )),
                                            i,
                                            m,
                                            d[n + 12],
                                            20,
                                            -1_926_607_734,
                                        )),
                                        (r = md5_hh(
                                            r,
                                            (i = md5_hh(
                                                i,
                                                (m = md5_hh(m, f, r, i, d[n + 5], 4, -378_558)),
                                                f,
                                                r,
                                                d[n + 8],
                                                11,
                                                -2_022_574_463,
                                            )),
                                            m,
                                            f,
                                            d[n + 11],
                                            16,
                                            1_839_030_562,
                                        )),
                                        i,
                                        m,
                                        d[n + 14],
                                        23,
                                        -35_309_556,
                                    )),
                                    (r = md5_hh(
                                        r,
                                        (i = md5_hh(
                                            i,
                                            (m = md5_hh(m, f, r, i, d[n + 1], 4, -1_530_992_060)),
                                            f,
                                            r,
                                            d[n + 4],
                                            11,
                                            1_272_893_353,
                                        )),
                                        m,
                                        f,
                                        d[n + 7],
                                        16,
                                        -155_497_632,
                                    )),
                                    i,
                                    m,
                                    d[n + 10],
                                    23,
                                    -1_094_730_640,
                                )),
                                (r = md5_hh(
                                    r,
                                    (i = md5_hh(
                                        i,
                                        (m = md5_hh(m, f, r, i, d[n + 13], 4, 681_279_174)),
                                        f,
                                        r,
                                        d[n + 0],
                                        11,
                                        -358_537_222,
                                    )),
                                    m,
                                    f,
                                    d[n + 3],
                                    16,
                                    -722_521_979,
                                )),
                                i,
                                m,
                                d[n + 6],
                                23,
                                76_029_189,
                            )),
                            (r = md5_hh(
                                r,
                                (i = md5_hh(
                                    i,
                                    (m = md5_hh(m, f, r, i, d[n + 9], 4, -640_364_487)),
                                    f,
                                    r,
                                    d[n + 12],
                                    11,
                                    -421_815_835,
                                )),
                                m,
                                f,
                                d[n + 15],
                                16,
                                530_742_520,
                            )),
                            i,
                            m,
                            d[n + 2],
                            23,
                            -995_338_651,
                        )),
                        (r = md5_ii(
                            r,
                            (i = md5_ii(
                                i,
                                (m = md5_ii(m, f, r, i, d[n + 0], 6, -198_630_844)),
                                f,
                                r,
                                d[n + 7],
                                10,
                                1_126_891_415,
                            )),
                            m,
                            f,
                            d[n + 14],
                            15,
                            -1_416_354_905,
                        )),
                        i,
                        m,
                        d[n + 5],
                        21,
                        -57_434_055,
                    )),
                    (r = md5_ii(
                        r,
                        (i = md5_ii(
                            i,
                            (m = md5_ii(m, f, r, i, d[n + 12], 6, 1_700_485_571)),
                            f,
                            r,
                            d[n + 3],
                            10,
                            -1_894_986_606,
                        )),
                        m,
                        f,
                        d[n + 10],
                        15,
                        -1_051_523,
                    )),
                    i,
                    m,
                    d[n + 1],
                    21,
                    -2_054_922_799,
                )),
                (r = md5_ii(
                    r,
                    (i = md5_ii(
                        i,
                        (m = md5_ii(m, f, r, i, d[n + 8], 6, 1_873_313_359)),
                        f,
                        r,
                        d[n + 15],
                        10,
                        -30_611_744,
                    )),
                    m,
                    f,
                    d[n + 6],
                    15,
                    -1_560_198_380,
                )),
                i,
                m,
                d[n + 13],
                21,
                1_309_151_649,
            )),
            (r = md5_ii(
                r,
                (i = md5_ii(
                    i,
                    (m = md5_ii(m, f, r, i, d[n + 4], 6, -145_523_070)),
                    f,
                    r,
                    d[n + 11],
                    10,
                    -1_120_210_379,
                )),
                m,
                f,
                d[n + 2],
                15,
                718_787_259,
            )),
            i,
            m,
            d[n + 9],
            21,
            -343_485_551,
        )),
            (m = safe_add(m, h)),
            (f = safe_add(f, t)),
            (r = safe_add(r, g)),
            (i = safe_add(i, e)));
    }
    return [m, f, r, i];
}

function md5_cmn(d: number, _: number, m: number, f: number, r: number, i: number): number {
    return safe_add(bit_rol(safe_add(safe_add(_, d), safe_add(f, i)), r), m);
}

function md5_ff(
    d: number,
    _: number,
    m: number,
    f: number,
    r: number,
    i: number,
    n: number,
): number {
    return md5_cmn((_ & m) | (~_ & f), d, _, r, i, n);
}

function md5_gg(
    d: number,
    _: number,
    m: number,
    f: number,
    r: number,
    i: number,
    n: number,
): number {
    return md5_cmn((_ & f) | (m & ~f), d, _, r, i, n);
}

function md5_hh(
    d: number,
    _: number,
    m: number,
    f: number,
    r: number,
    i: number,
    n: number,
): number {
    return md5_cmn(_ ^ m ^ f, d, _, r, i, n);
}

function md5_ii(
    d: number,
    _: number,
    m: number,
    f: number,
    r: number,
    i: number,
    n: number,
): number {
    return md5_cmn(m ^ (_ | ~f), d, _, r, i, n);
}

function safe_add(d: number, _: number): number {
    const m = (65_535 & d) + (65_535 & _);
    return (((d >> 16) + (_ >> 16) + (m >> 16)) << 16) | (65_535 & m);
}

function bit_rol(d: number, _: number): number {
    return (d << _) | (d >>> (32 - _));
}
