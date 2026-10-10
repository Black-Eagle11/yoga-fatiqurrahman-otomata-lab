// test/domain/usecases/get_popular_tv_test.dart

import 'package:dartz/dartz.dart';
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/domain/usecases/get_popular_tv.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/mockito.dart';

import '../../helpers/test_helper.mocks.dart';

void main() {
  late GetPopularTv usecase;
  late MockTvRepository mockTvRepository;

  setUp(() {
    mockTvRepository = MockTvRepository();
    usecase = GetPopularTv(mockTvRepository);
  });

  final tTvList = <Tv>[];

  group('GetPopularTv Tests', () {
    test('should get list of tv from the repository when execute is called',
        () async {
      // arrange
      when(mockTvRepository.getPopularTv())
          .thenAnswer((_) async => Right(tTvList));

      // act
      final result = await usecase.execute();

      // assert
      expect(result, Right(tTvList));
      verify(mockTvRepository.getPopularTv()).called(1);
      verifyNoMoreInteractions(mockTvRepository);
    });
  });
}
