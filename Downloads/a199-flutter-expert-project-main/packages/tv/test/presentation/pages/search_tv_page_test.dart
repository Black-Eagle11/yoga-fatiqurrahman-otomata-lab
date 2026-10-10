// test/presentation/pages/search_tv_page_test.dart
import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/presentation/pages/search_tv_page.dart';
import 'package:ditonton/presentation/provider/tv_search_notifier.dart';
import 'package:ditonton/presentation/widgets/tv_card_list.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';
import 'package:provider/provider.dart';

import 'search_tv_page_test.mocks.dart';

@GenerateMocks([TvSearchNotifier])
void main() {
  late MockTvSearchNotifier mockNotifier;

  setUp(() {
    mockNotifier = MockTvSearchNotifier();

    when(mockNotifier.fetchTvSearch(any)).thenAnswer((_) async {});

    // default getter biar aman
    when(mockNotifier.state).thenReturn(RequestState.empty);
    when(mockNotifier.searchResult).thenReturn(<Tv>[]);
    when(mockNotifier.message).thenReturn('');
  });

  Widget makeTestableWidget(Widget body) {
    return ChangeNotifierProvider<TvSearchNotifier>.value(
      value: mockNotifier,
      child: MaterialApp(home: body),
    );
  }

  const tTv = Tv.watchlist(
    id: 1,
    name: 'Test TV',
    posterPath: 'posterPath',
    overview: 'overview',
  );

  testWidgets('onSubmitted should call fetchTvSearch with query', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.empty);

    await tester.pumpWidget(makeTestableWidget(const SearchTvPage()));

    final textField = find.byType(TextField);
    expect(textField, findsOneWidget);

    await tester.enterText(textField, 'spiderman');
    await tester.testTextInput.receiveAction(TextInputAction.search);
    await tester.pump();

    verify(mockNotifier.fetchTvSearch('spiderman')).called(1);
  });

  testWidgets('when loading -> show CircularProgressIndicator', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loading);

    await tester.pumpWidget(makeTestableWidget(const SearchTvPage()));
    await tester.pump();

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('when loaded -> show ListView and TvCard', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.loaded);
    when(mockNotifier.searchResult).thenReturn(<Tv>[tTv]);

    await tester.pumpWidget(makeTestableWidget(const SearchTvPage()));
    await tester.pump();

    expect(find.byType(ListView), findsOneWidget);
    expect(find.byType(TvCard), findsOneWidget);
  });

  testWidgets('when error -> show error message text with key', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.error);
    when(mockNotifier.message).thenReturn('Something went wrong');

    await tester.pumpWidget(makeTestableWidget(const SearchTvPage()));
    await tester.pump();

    expect(find.byKey(const Key('error_message')), findsOneWidget);
    expect(find.text('Something went wrong'), findsOneWidget);
  });

  testWidgets('when empty -> show SizedBox.shrink()', (tester) async {
    when(mockNotifier.state).thenReturn(RequestState.empty);

    await tester.pumpWidget(makeTestableWidget(const SearchTvPage()));
    await tester.pump();

    expect(find.byType(SizedBox), findsWidgets); // ada SizedBox(height: 16/8) juga
    // yang penting: gak ada ListView / progress / error
    expect(find.byType(ListView), findsNothing);
    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(find.byKey(const Key('error_message')), findsNothing);
  });
}
