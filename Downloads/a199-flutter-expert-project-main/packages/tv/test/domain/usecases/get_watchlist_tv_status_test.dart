import 'package:ditonton/domain/usecases/get_watchlist_tv_status.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/mockito.dart';

import '../../helpers/test_helper.mocks.dart';

void main() {
  late GetWatchListTvStatus usecase;
  late MockTvRepository mockTvRepository;

  setUp(() {
    mockTvRepository = MockTvRepository();
    usecase = GetWatchListTvStatus(mockTvRepository);
  });

  const tId = 1;

  test('should get watchlist tv status from repository', () async {
    // arrange
    when(mockTvRepository.isAddedToWatchlistTv(tId))
        .thenAnswer((_) async => true);

    // act
    final result = await usecase.execute(tId);

    // assert
    expect(result, true);
    verify(mockTvRepository.isAddedToWatchlistTv(tId)).called(1);
    verifyNoMoreInteractions(mockTvRepository);
  });
}
