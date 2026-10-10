import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/season_detail.dart';
import 'package:ditonton/domain/usecases/get_tv_season_detail.dart';
import 'package:flutter/foundation.dart';

class SeasonDetailNotifier extends ChangeNotifier {
  SeasonDetailNotifier({required this.getTvSeasonDetail});

  final GetTvSeasonDetail getTvSeasonDetail;

  RequestState _state = RequestState.empty;
  RequestState get state => _state;

  SeasonDetail? _season;
  SeasonDetail? get season => _season;

  String _message = '';
  String get message => _message;

  Future<void> fetchSeasonDetail({
    required int tvId,
    required int seasonNumber,
  }) async {
    _state = RequestState.loading;
    _message = '';
    notifyListeners();

    final result = await getTvSeasonDetail.execute(
      tvId: tvId,
      seasonNumber: seasonNumber,
    );

    result.fold(
      (failure) {
        _state = RequestState.error;
        _message = failure.message;
        notifyListeners();
      },
      (data) {
        _season = data;
        _state = RequestState.loaded;
        notifyListeners();
      },
    );
  }
}
