const {
    fullDeck,
    handValue,
} = require( "." );

function* lazyCombs( arr, k ) {
    const n = arr.length;
    if ( k > n ) return;
    const indices = Array.from( { length: k }, ( _, i ) => i );
    const hand = indices.map( i => arr[ i ] );
    yield hand;
    while ( true ) {
        let i = k - 1;
        while ( i >= 0 && indices[ i ] === i + n - k ) i--;
        if ( i < 0 ) return;
        indices[ i ]++;
        for ( let j = i + 1; j < k; j++ ) indices[ j ] = indices[ j - 1 ] + 1;
        for ( let j = 0; j < k; j++ ) hand[ j ] = arr[ indices[ j ] ];
        yield hand;
    }
}

function bench( label, count ) {
    const deck = fullDeck( true );
    const gen  = lazyCombs( deck, 7 );
    const t0   = performance.now();
    for ( let i = 0; i < count; i++ ) {
        const { value, done } = gen.next();
        if ( done ) break;
        handValue( value );
    }
    const ms  = performance.now() - t0;
    const hps = Math.round( count / ( ms / 1000 ) ).toLocaleString();
    console.log( `  ${ count.toLocaleString().padStart( 12 ) } hands  |  ${ ms.toFixed( 2 ).padStart( 10 ) } ms  |  ${ hps.padStart( 14 ) } hands/sec` );
}

test( "benchmark: 7-card hand evaluator throughput", () => {
    console.log( "\n  ── Poker Evaluator Benchmark ──────────────────────────────────────" );
    console.log( `  ${ "hands".padStart( 12 ) }        |  ${ "time".padStart( 10 ) }      |  ${ "throughput".padStart( 14 ) }` );
    console.log( "  " + "─".repeat( 67 ) );
    bench( "100",       100 );
    bench( "10k",       10_000 );
    bench( "1M",        1_000_000 );
    console.log( "  " + "─".repeat( 67 ) );
    expect( true ).toBe( true );
}, 60_000 );
