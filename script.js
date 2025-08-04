$(document).ready(function() {
    // --- Configuration & Global Variables ---
    const backendUrl = 'https://58e4837f-1c6a-46e9-ae00-04df0910a734-00-12zd0ewyr11y4.pike.replit.dev/get-best-move';
    let board = null;
    let game = new Chess();
    let playerColor = 'w';
    let selectedElo = 1500;

    // --- DOM Elements ---
    const $status = $('#status');
    const $suggestedMove = $('#suggestedMove');
    const $evaluation = $('#evaluation');
    const $explanation = $('#explanation');
    const $pgnHistory = $('#pgn-history');
    const $moveInput = $('#moveInput');

    // --- Core Functions ---

    // This function sends the current game state to your backend
    async function getBestMove() {
        updateStatus('🤖 Analyzing position, please wait...');
        try {
            const response = await fetch(backendUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fen: game.fen(),
                    elo: selectedElo
                })
            });

            if (!response.ok) {
                throw new Error(`Backend error: ${response.statusText}`);
            }

            const data = await response.json();
            
            // Make the AI's move on the board
            game.move(data.best_move, { sloppy: true });
            board.position(game.fen());
            
            // Display the analysis
            $suggestedMove.text(data.best_move);
            $evaluation.text(data.evaluation || 'N/A');
            $explanation.text(data.explanation || 'No explanation provided.');
            
            // Highlight the AI's move
            highlightMove(data.best_move);

            updateStatus(`AI moved. It's now ${game.turn() === 'w' ? 'White' : 'Black'}'s turn.`);
            updatePgn();

        } catch (error) {
            console.error('Error fetching best move:', error);
            updateStatus('Error connecting to the analysis server. Please check the backend.');
        }
    }

    // This function handles what happens when a player moves a piece
    function onDrop(source, target) {
        // see if the move is legal
        let move = game.move({
            from: source,
            to: target,
            promotion: 'q' // NOTE: always promote to a queen for simplicity
        });

        // illegal move
        if (move === null) return 'snapback';

        // Highlight player's move
        highlightMove(move.san);
        updatePgn();
        
        // If the move was legal, ask the AI for its move
        window.setTimeout(getBestMove, 250);
    }

    // This function is called when a piece drag starts
    function onDragStart(source, piece) {
        // do not pick up pieces if the game is over
        if (game.game_over()) return false;

        // only pick up pieces for the side to move
        if ((game.turn() === 'w' && piece.search(/^b/) !== -1) ||
            (game.turn() === 'b' && piece.search(/^w/) !== -1)) {
            return false;
        }
        
        // Or if it's not the player's turn (in a player vs AI setup)
        if (game.turn() !== playerColor) {
            return false;
        }
    }
    
    // update the board position after the piece snap
    // for castling, en passant, pawn promotion
    function onSnapEnd() {
        board.position(game.fen());
    }

    // --- Helper Functions ---
    function updateStatus(message) {
        $status.text(message);
    }

    function updatePgn() {
        $pgnHistory.text(game.pgn());
        $pgnHistory.scrollTop($pgnHistory[0].scrollHeight); // Auto-scroll
    }

    function resetGame() {
        game.reset();
        board.position('start');
        $suggestedMove.text('-');
        $evaluation.text('-');
        $explanation.text('A new match has started. Choose your color and make a move.');
        updatePgn();
        removeHighlights();
        updateStatus('New match started. Select your color.');
    }
    
    function highlightMove(move) {
        removeHighlights(); // Clear previous highlights
        const moveObj = game.history({ verbose: true }).slice(-1)[0];
        if(moveObj) {
            $('#myBoard .square-' + moveObj.from).addClass('highlight-dark');
            $('#myBoard .square-' + moveObj.to).addClass('highlight-dark');
        }
    }

    function removeHighlights() {
        $('.square-55d63').removeClass('highlight-light highlight-dark');
    }

    // --- Event Handlers ---
    $('#startBtn').on('click', resetGame);
    
    $('#endBtn').on('click', () => {
        game.reset();
        board.position('start');
        updateStatus('Game ended. Press "Start New Match" to begin again.');
        $suggestedMove.text('-');
        $evaluation.text('-');
        $explanation.text('Game has been ended.');
        $pgnHistory.text('');
        removeHighlights();
    });

    $('.btn-color').on('click', function() {
        playerColor = $(this).attr('id') === 'playWhite' ? 'w' : 'b';
        $('.btn-color').removeClass('active');
        $(this).addClass('active');
        updateStatus(`You are playing as ${playerColor === 'w' ? 'White' : 'Black'}. It's White's turn.`);
        // If player chooses black, AI (white) makes the first move.
        if (playerColor === 'b' && game.turn() === 'w') {
            window.setTimeout(getBestMove, 250);
        }
    });

    $('.btn-elo').on('click', function() {
        selectedElo = parseInt($(this).data('elo'));
        $('.btn-elo').removeClass('active');
        $(this).addClass('active');
        updateStatus(`Difficulty set to ELO ${selectedElo}.`);
    });

    $('#submitMove').on('click', function() {
        const moveStr = $moveInput.val();
        const move = game.move(moveStr, { sloppy: true });
        
        if (move === null) {
            alert('Invalid move format. Use UCI format (e.g., e2e4).');
        } else {
            board.position(game.fen());
            updatePgn();
            highlightMove(move.san);
            window.setTimeout(getBestMove, 250);
        }
        $moveInput.val('');
    });

    // --- Initialization ---
    const config = {
        draggable: true,
        position: 'start',
        onDragStart: onDragStart,
        onDrop: onDrop,
        onSnapEnd: onSnapEnd,
        highlightClass: 'highlight-light',
        pieceTheme: 'https://chessboardjs.com/img/chesspieces/wikipedia/{piece}.png'
    };
    board = Chessboard('myBoard', config);
    
    // Initial setup message
    updateStatus('Welcome! Click "Start New Match" to begin.');
});